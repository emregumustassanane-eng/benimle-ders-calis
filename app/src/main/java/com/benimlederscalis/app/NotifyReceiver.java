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

        if (NotificationHelper.ACTION_FIRE.equals(action)) {
            String title = intent.getStringExtra(NotificationHelper.EXTRA_TITLE);
            String body = intent.getStringExtra(NotificationHelper.EXTRA_BODY);
            String channel = intent.getStringExtra(NotificationHelper.EXTRA_CHANNEL);
            NotificationHelper.post(ctx, id, title == null ? "Benimle Ders Çalış" : title,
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
