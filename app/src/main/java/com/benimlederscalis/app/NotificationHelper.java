package com.benimlederscalis.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.Random;

/**
 * Device notifications: channels, immediate posts, one-shot alarms (timer end)
 * and repeating daily study reminders. Framework APIs only (no androidx).
 */
public final class NotificationHelper {
    public static final String CHANNEL_TIMER = "study_timer";
    public static final String CHANNEL_REMINDER = "study_reminders";
    /** Timer end with the phone's alarm sound, repeating until dismissed. */
    public static final String CHANNEL_ALARM = "study_alarm_v1";
    public static final String ACTION_STOP_ALARM = "com.benimlederscalis.app.STOP_ALARM";
    private static final String KEY_ALARM_ON = "alarm_enabled";

    public static final String ACTION_FIRE = "com.benimlederscalis.app.NOTIFY_FIRE";
    public static final String ACTION_DAILY = "com.benimlederscalis.app.NOTIFY_DAILY";
    public static final String EXTRA_ID = "notif_id";
    public static final String EXTRA_TITLE = "notif_title";
    public static final String EXTRA_BODY = "notif_body";
    public static final String EXTRA_CHANNEL = "notif_channel";
    public static final String EXTRA_TIME = "notif_time";

    private static final String NOTIFY_PREFS = "benimle_ders_calis_notify_prefs";
    private static final String KEY_DAILY_TIMES = "daily_times";
    private static final String KEY_PENDING_IDS = "pending_one_shot";
    private static final int DAILY_ID_BASE = 2000;
    private static final int MAX_DAILY = 12;

    private NotificationHelper() {}

    public static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel timer = new NotificationChannel(CHANNEL_TIMER, L.s(ctx, "Çalışma Sayacı", "Study Timer"), NotificationManager.IMPORTANCE_HIGH);
        timer.setDescription(L.s(ctx, "Çalışma ve mola süresi bittiğinde haber verir", "Lets you know when a focus or break session ends"));
        timer.enableVibration(true);
        nm.createNotificationChannel(timer);
        NotificationChannel reminder = new NotificationChannel(CHANNEL_REMINDER, L.s(ctx, "Hatırlatıcılar", "Reminders"), NotificationManager.IMPORTANCE_DEFAULT);
        reminder.setDescription(L.s(ctx, "Günlük çalışma hatırlatmaları ve başarımlar", "Daily study reminders and achievements"));
        nm.createNotificationChannel(reminder);
        NotificationChannel alarm = new NotificationChannel(CHANNEL_ALARM, L.s(ctx, "Süre Bitti Alarmı", "Time's Up Alarm"), NotificationManager.IMPORTANCE_HIGH);
        alarm.setDescription(L.s(ctx, "Planlanan çalışma veya mola süresi bitince alarm sesi çalar", "Plays an alarm sound when your planned focus or break time ends"));
        alarm.enableVibration(true);
        alarm.setVibrationPattern(new long[]{0, 600, 400, 600, 400, 600});
        alarm.setBypassDnd(false);
        alarm.setSound(alarmSoundUri(), new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build());
        nm.createNotificationChannel(alarm);
    }

    static Uri alarmSoundUri() {
        Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        return u;
    }

    public static void setAlarmEnabled(Context ctx, boolean on) {
        ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ALARM_ON, on).apply();
    }

    public static boolean alarmEnabled(Context ctx) {
        return ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ALARM_ON, true);
    }

    public static boolean hasPermission(Context ctx) {
        if (Build.VERSION.SDK_INT >= 33
            && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm == null || Build.VERSION.SDK_INT < 24 || nm.areNotificationsEnabled();
    }

    public static void post(Context ctx, int id, String title, String body, String channel) {
        ensureChannels(ctx);
        if (!hasPermission(ctx)) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, id, open, pendingFlags());

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(ctx, channel)
            : new Notification.Builder(ctx);
        b.setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setColor(0xFFC2703D)
            .setWhen(System.currentTimeMillis())
            .setShowWhen(true);
        boolean isAlarm = CHANNEL_ALARM.equals(channel);
        if (Build.VERSION.SDK_INT < 26) {
            b.setDefaults(isAlarm ? Notification.DEFAULT_VIBRATE | Notification.DEFAULT_LIGHTS : Notification.DEFAULT_ALL);
            if (isAlarm) b.setSound(alarmSoundUri(), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
            b.setPriority(CHANNEL_TIMER.equals(channel) || isAlarm ? Notification.PRIORITY_HIGH : Notification.PRIORITY_DEFAULT);
        }
        if (isAlarm) {
            b.setCategory(Notification.CATEGORY_ALARM);
            if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(60000L); // en fazla 1 dakika çalsın
            Intent stop = new Intent(ctx, NotifyReceiver.class);
            stop.setAction(ACTION_STOP_ALARM);
            stop.putExtra(EXTRA_ID, id);
            PendingIntent stopPi = PendingIntent.getBroadcast(ctx, id + 50000, stop, pendingFlags());
            b.addAction(new Notification.Action.Builder(null, L.s(ctx, "⏹ Durdur", "⏹ Stop"), stopPi).build());
        }
        Notification n = b.build();
        if (isAlarm) n.flags |= Notification.FLAG_INSISTENT; // ses kapatılana kadar tekrarlar
        nm.notify(id, n);
    }

    private static int pendingFlags() {
        return PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
    }

    private static PendingIntent alarmIntent(Context ctx, int id, Intent extras, int flags) {
        Intent i = new Intent(ctx, NotifyReceiver.class);
        i.setAction(extras.getAction());
        i.putExtras(extras);
        return PendingIntent.getBroadcast(ctx, id, i, flags);
    }

    private static void setAlarm(Context ctx, long atMs, PendingIntent pi) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        try {
            if (Build.VERSION.SDK_INT >= 23) {
                if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pi);
                else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, atMs, pi);
            }
        } catch (SecurityException e) {
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pi);
            else am.set(AlarmManager.RTC_WAKEUP, atMs, pi);
        }
    }

    // ---------------------------------------------------------------- one-shot (timer end)
    public static void scheduleAt(Context ctx, int id, long epochMs, String title, String body) {
        Intent extras = new Intent(ACTION_FIRE);
        extras.putExtra(EXTRA_ID, id);
        extras.putExtra(EXTRA_TITLE, title);
        extras.putExtra(EXTRA_BODY, body);
        extras.putExtra(EXTRA_CHANNEL, alarmEnabled(ctx) ? CHANNEL_ALARM : CHANNEL_TIMER);
        setAlarm(ctx, Math.max(epochMs, System.currentTimeMillis() + 1000L), alarmIntent(ctx, id, extras, pendingFlags()));
        // Remember it so it can be re-armed after a reboot
        SharedPreferences sp = ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE);
        sp.edit()
            .putLong(KEY_PENDING_IDS + "_" + id + "_at", epochMs)
            .putString(KEY_PENDING_IDS + "_" + id + "_title", title)
            .putString(KEY_PENDING_IDS + "_" + id + "_body", body)
            .apply();
        addPendingId(sp, id);
    }

    public static void cancel(Context ctx, int id) {
        Intent extras = new Intent(ACTION_FIRE);
        int flags = PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = alarmIntent(ctx, id, extras, flags);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (pi != null && am != null) {
            am.cancel(pi);
            pi.cancel();
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(id);
        forgetOneShot(ctx, id);
    }

    static void forgetOneShot(Context ctx, int id) {
        SharedPreferences sp = ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE);
        String ids = sp.getString(KEY_PENDING_IDS, "");
        StringBuilder out = new StringBuilder();
        for (String s : ids.split(",")) {
            if (s.length() == 0 || s.equals(String.valueOf(id))) continue;
            if (out.length() > 0) out.append(',');
            out.append(s);
        }
        sp.edit()
            .putString(KEY_PENDING_IDS, out.toString())
            .remove(KEY_PENDING_IDS + "_" + id + "_at")
            .remove(KEY_PENDING_IDS + "_" + id + "_title")
            .remove(KEY_PENDING_IDS + "_" + id + "_body")
            .apply();
    }

    private static void addPendingId(SharedPreferences sp, int id) {
        String ids = sp.getString(KEY_PENDING_IDS, "");
        for (String s : ids.split(",")) if (s.equals(String.valueOf(id))) return;
        sp.edit().putString(KEY_PENDING_IDS, ids.length() == 0 ? String.valueOf(id) : ids + "," + id).apply();
    }

    // ---------------------------------------------------------------- daily reminders
    public static void setDailyReminders(Context ctx, String jsonTimes) {
        SharedPreferences sp = ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE);
        cancelDaily(ctx);
        sp.edit().putString(KEY_DAILY_TIMES, jsonTimes == null ? "[]" : jsonTimes).apply();
        armDaily(ctx);
    }

    private static void cancelDaily(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        for (int i = 0; i < MAX_DAILY; i++) {
            Intent extras = new Intent(ACTION_DAILY);
            int flags = PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent pi = alarmIntent(ctx, DAILY_ID_BASE + i, extras, flags);
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        }
    }

    /** (Re-)arms every saved daily time for its next occurrence. */
    public static void armDaily(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(sp.getString(KEY_DAILY_TIMES, "[]"));
            for (int i = 0; i < arr.length() && i < MAX_DAILY; i++) {
                armDailySlot(ctx, i, arr.getString(i));
            }
        } catch (Exception ignored) {
        }
    }

    static void armDailySlot(Context ctx, int slot, String hhmm) {
        String[] parts = hhmm.trim().split(":");
        if (parts.length != 2) return;
        int h, m;
        try {
            h = Integer.parseInt(parts[0]);
            m = Integer.parseInt(parts[1]);
        } catch (NumberFormatException e) {
            return;
        }
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, h);
        c.set(Calendar.MINUTE, m);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= System.currentTimeMillis() + 5000L) c.add(Calendar.DAY_OF_YEAR, 1);

        Intent extras = new Intent(ACTION_DAILY);
        extras.putExtra(EXTRA_ID, DAILY_ID_BASE + slot);
        extras.putExtra(EXTRA_TIME, hhmm);
        setAlarm(ctx, c.getTimeInMillis(), alarmIntent(ctx, DAILY_ID_BASE + slot, extras, pendingFlags()));
    }

    /** Re-arms one-shot alarms that were still in the future when the device rebooted. */
    public static void rearmOneShots(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE);
        String ids = sp.getString(KEY_PENDING_IDS, "");
        for (String s : ids.split(",")) {
            if (s.length() == 0) continue;
            int id;
            try {
                id = Integer.parseInt(s);
            } catch (NumberFormatException e) {
                continue;
            }
            long at = sp.getLong(KEY_PENDING_IDS + "_" + id + "_at", 0L);
            String title = sp.getString(KEY_PENDING_IDS + "_" + id + "_title", "");
            String body = sp.getString(KEY_PENDING_IDS + "_" + id + "_body", "");
            if (at > System.currentTimeMillis()) scheduleAt(ctx, id, at, title, body);
            else forgetOneShot(ctx, id);
        }
    }

    // ---------------------------------------------------------------- reminder texts
    static boolean studiedToday(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        return prefs.getBoolean("studied_today", false) && today.equals(prefs.getString("last_study_date", ""));
    }

    static String[] pickReminderText(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        int streak = prefs.getInt("streak_days", 0);
        if (streak > 1 && new Random().nextBoolean()) {
            return new String[]{
                L.n(ctx, "🔥 {#} günlük serin tehlikede!", "🔥 Your {#}-day streak is at risk!", streak),
                L.s(ctx, "Bugün de çalışırsan serin büyümeye devam eder. Minik dostun seni bekliyor 🐾", "Study today too and your streak keeps growing. Your little buddy is waiting 🐾")};
        }
        // {title tr, title en, body tr, body en}
        String[][] texts = {
            {"🐾 Minik dostun seni bekliyor", "🐾 Your little buddy is waiting",
             "Masadaki arkadaşın kuyruğunu sallıyor. Birlikte kısa bir çalışma yapalım mı? 📚", "Your desk buddy is wagging its tail. Shall we do a short study session together? 📚"},
            {"☕ Çay hazır, masa hazır", "☕ Tea's ready, desk's ready",
             "25 dakikacık odaklanalım, sonra mola bizim! 🌧️", "Let's focus for just 25 minutes, then the break is ours! 🌧️"},
            {"📖 Bugün henüz çalışmadık", "📖 We haven't studied yet today",
             "Küçük bir adım bile serini korur. Hadi başlayalım! ✨", "Even a small step keeps your streak alive. Let's get started! ✨"},
            {"🌙 Odan seni özledi", "🌙 Your room misses you",
             "Yağmur sesi açık, lamba yanıyor. Sadece bir tur? 🍅", "The rain is on and the lamp is lit. Just one round? 🍅"},
            {"🐱 Patiler masada!", "🐱 Paws on the desk!",
             "Evcil hayvanın kitabının üstüne yattı, biraz çalışalım ki kalksın 😺", "Your pet is lying on your book. Let's study a bit so it moves 😺"}
        };
        String[] t = texts[new Random().nextInt(texts.length)];
        return new String[]{L.s(ctx, t[0], t[1]), L.s(ctx, t[2], t[3])};
    }
}
