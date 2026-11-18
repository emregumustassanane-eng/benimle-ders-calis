package com.benimlederscalis.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Fires scheduled notifications (timer end + daily reminders) and re-arms
 * everything after a reboot or app update, so reminders work while the app
 * is closed.
 */
public class NotifyReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String action = intent.getAction();
        if (action == null) return;

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            NotificationHelper.armDaily(ctx);
            NotificationHelper.rearmOneShots(ctx);
            return;
        }

        int id = intent.getIntExtra(NotificationHelper.EXTRA_ID, 1);

        if (NotificationHelper.ACTION_STOP_ALARM.equals(action)) {
            android.app.NotificationManager nm = (android.app.NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(id);
            return;
        }

        if (NotificationHelper.ACTION_FIRE.equals(action)) {
            // Süre bitti: çalışırken açılan "Rahatsız Etmeyin" kapanır, önceki ayar geri gelir.
            FocusDnd.off(ctx);
            String title = intent.getStringExtra(NotificationHelper.EXTRA_TITLE);
            String body = intent.getStringExtra(NotificationHelper.EXTRA_BODY);
            String channel = intent.getStringExtra(NotificationHelper.EXTRA_CHANNEL);
            // Uygulama ekrandayken alarmı uygulama kendisi çalar (Durdur kartıyla)
            if (MainActivity.inForeground && NotificationHelper.CHANNEL_ALARM.equals(channel)) channel = NotificationHelper.CHANNEL_TIMER;
            if (MainActivity.inForeground) { NotificationHelper.forgetOneShot(ctx, id); return; }
            NotificationHelper.post(ctx, id, title == null ? L.s(ctx, "Benimle Ders Çalış", "Study With Me") : title,
                body == null ? "" : body, channel == null ? NotificationHelper.CHANNEL_TIMER : channel);
            NotificationHelper.forgetOneShot(ctx, id);
        } else if (NotificationHelper.ACTION_DAILY.equals(action)) {
            if (!NotificationHelper.studiedToday(ctx)) {
                String[] t = NotificationHelper.pickReminderText(ctx);
                NotificationHelper.post(ctx, id, t[0], t[1], NotificationHelper.CHANNEL_REMINDER);
            }
            // Daily alarms are one-shot; schedule tomorrow's occurrence
            String time = intent.getStringExtra(NotificationHelper.EXTRA_TIME);
            if (time != null) NotificationHelper.armDailySlot(ctx, id - 2000, time);
        }
    }
}
