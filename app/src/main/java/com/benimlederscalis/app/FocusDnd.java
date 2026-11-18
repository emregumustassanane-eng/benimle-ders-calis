package com.benimlederscalis.app;

import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

/**
 * Çalışırken bildirimleri engelleme: telefonu "Rahatsız Etmeyin" (yalnızca
 * alarmlar) moduna alır, seans bitince kullanıcının önceki ayarını geri yükler.
 * Android bunun için kullanıcının "Rahatsız Etmeyin erişimi" vermesini ister.
 */
public final class FocusDnd {
    private static final String PREFS = "benimle_ders_calis_dnd_prefs";
    private static final String KEY_ACTIVE = "dnd_active";
    private static final String KEY_PREV = "dnd_prev_filter";

    private FocusDnd() {}

    private static NotificationManager nm(Context ctx) {
        return (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    public static boolean supported() {
        return Build.VERSION.SDK_INT >= 23;
    }

    public static boolean granted(Context ctx) {
        if (!supported()) return false;
        NotificationManager m = nm(ctx);
        return m != null && m.isNotificationPolicyAccessGranted();
    }

    public static boolean active(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ACTIVE, false);
    }

    /** Turns DND on (alarms still ring). Returns false if access is missing. */
    public static boolean on(Context ctx) {
        if (!granted(ctx)) return false;
        NotificationManager m = nm(ctx);
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            if (!p.getBoolean(KEY_ACTIVE, false)) {
                p.edit().putInt(KEY_PREV, m.getCurrentInterruptionFilter()).putBoolean(KEY_ACTIVE, true).apply();
            }
            m.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Restores the filter the user had before the session. */
    public static void off(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!p.getBoolean(KEY_ACTIVE, false)) return;
        p.edit().putBoolean(KEY_ACTIVE, false).apply();
        if (!granted(ctx)) return;
        NotificationManager m = nm(ctx);
        try {
            // The user may have changed DND by hand meanwhile: only undo our own change.
            if (m.getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_ALARMS) {
                int prev = p.getInt(KEY_PREV, NotificationManager.INTERRUPTION_FILTER_ALL);
                if (prev == NotificationManager.INTERRUPTION_FILTER_UNKNOWN) prev = NotificationManager.INTERRUPTION_FILTER_ALL;
                m.setInterruptionFilter(prev);
            }
        } catch (Exception e) { /* ignore */ }
    }
}
