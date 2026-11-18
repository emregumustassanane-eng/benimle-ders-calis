package com.benimlederscalis.app;

import android.Manifest;
import android.app.Activity;
import android.os.Build;
import android.webkit.JavascriptInterface;

/** JS bridge exposed to the WebView as window.AndroidNotify. */
public class NotifyBridge {
    public static final int PERMISSION_REQUEST_CODE = 4242;
    private final Activity activity;

    public NotifyBridge(Activity activity) {
        this.activity = activity;
        NotificationHelper.ensureChannels(activity);
    }

    @JavascriptInterface
    public void notifyNow(String title, String body) {
        NotificationHelper.post(activity, (int) (System.currentTimeMillis() % 100000) + 3000, title, body,
            NotificationHelper.CHANNEL_REMINDER);
    }

    @JavascriptInterface
    public void scheduleAt(int id, long epochMs, String title, String body) {
        NotificationHelper.scheduleAt(activity, id, epochMs, title, body);
    }

    @JavascriptInterface
    public void cancel(int id) {
        NotificationHelper.cancel(activity, id);
    }

    @JavascriptInterface
    public void setDailyReminders(String jsonTimesArray) {
        NotificationHelper.setDailyReminders(activity, jsonTimesArray);
    }

    @JavascriptInterface
    public void setLang(String lang) {
        L.set(activity, lang);
        NotificationHelper.ensureChannels(activity); // kanal adlarını yeni dile çevir
    }

    @JavascriptInterface
    public void setAlarmEnabled(boolean on) {
        NotificationHelper.setAlarmEnabled(activity, on);
    }

    // ---- Çalışırken bildirimleri engelle (Rahatsız Etmeyin) ----
    @JavascriptInterface
    public boolean dndSupported() { return FocusDnd.supported(); }

    @JavascriptInterface
    public boolean hasDndAccess() { return FocusDnd.granted(activity); }

    @JavascriptInterface
    public void openDndSettings() {
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    activity.startActivity(new android.content.Intent(android.provider.Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS));
                } catch (Exception e) { /* settings screen missing */ }
            }
        });
    }

    /** Returns false if DND access has not been granted. */
    @JavascriptInterface
    public boolean setFocusDnd(boolean on) {
        if (on) return FocusDnd.on(activity);
        FocusDnd.off(activity);
        return true;
    }

    @JavascriptInterface
    public boolean hasPermission() {
        return NotificationHelper.hasPermission(activity);
    }

    @JavascriptInterface
    public void requestPermission() {
        if (Build.VERSION.SDK_INT >= 33) {
            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION_REQUEST_CODE);
                }
            });
        }
    }
}
