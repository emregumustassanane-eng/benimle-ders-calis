package com.benimlederscalis.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.PowerManager;
import android.util.Base64;
import java.io.File;
import java.io.FileOutputStream;
import android.view.View;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.Manifest;
import android.os.Build;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView webView;
    private BillingBridge billing;
    private AdsBridge ads;
    private static final int GEO_PERMISSION_REQUEST_CODE = 4401;
    private String pendingGeoOrigin;
    private GeolocationPermissions.Callback pendingGeoCallback;
    public static final String PREFS_NAME = "benimle_ders_calis_widget_prefs";
    /** True while the app is on screen; the timer-end alarm then plays inside the app. */
    public static volatile boolean inForeground = false;

    private class StreakBridge {
        @JavascriptInterface
        public void syncStreak(int days, boolean studiedToday, String lastStudyDateISO) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            prefs.edit()
                .putInt("streak_days", days)
                .putBoolean("studied_today", studiedToday)
                .putString("last_study_date", lastStudyDateISO)
                .apply();
            // Trigger an immediate widget refresh so the user sees it update live, not just on the next periodic tick
            Intent updateIntent = new Intent(MainActivity.this, StreakWidgetProvider.class);
            updateIntent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            int[] ids = AppWidgetManager.getInstance(getApplication())
                .getAppWidgetIds(new ComponentName(getApplication(), StreakWidgetProvider.class));
            updateIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            sendBroadcast(updateIntent);
        }

        // The widget shows the pet currently in use: the web app renders its pixel
        // sprite in a normal and a sad pose (base64 PNG) and we keep both as files.
        @JavascriptInterface
        public void syncPet(String normalPngBase64, String sadPngBase64, String petName) {
            try {
                writePng(StreakWidgetProvider.PET_NORMAL_FILE, normalPngBase64);
                writePng(StreakWidgetProvider.PET_SAD_FILE, sadPngBase64);
                getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().putString("pet_name", petName).apply();
                Intent updateIntent = new Intent(MainActivity.this, StreakWidgetProvider.class);
                updateIntent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
                int[] ids = AppWidgetManager.getInstance(getApplication())
                    .getAppWidgetIds(new ComponentName(getApplication(), StreakWidgetProvider.class));
                updateIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
                sendBroadcast(updateIntent);
            } catch (Exception e) {
                // ignore: the widget keeps its previous image
            }
        }

        // Main exam goal for the "Sınav Geri Sayımı" widget (js/exam_goals.js).
        @JavascriptInterface
        public void syncExam(String name, String dateIso, int dailyMin, int todayMin, String todayIso) {
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                .putString("exam_name", name)
                .putString("exam_date", dateIso)
                .putInt("exam_daily_min", dailyMin)
                .putInt("exam_today_min", todayMin)
                .putString("exam_today_iso", todayIso)
                .apply();
            ExamWidgetProvider.refreshAll(getApplicationContext());
        }

        // Backups: a download link does nothing inside a WebView, so the JSON is
        // handed to the system share sheet (Drive, WhatsApp, e-posta, Dosyalar...).
        @JavascriptInterface
        public void shareText(final String fileName, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain");
                    send.putExtra(Intent.EXTRA_SUBJECT, fileName);
                    send.putExtra(Intent.EXTRA_TITLE, fileName);
                    send.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(send, L.s(MainActivity.this, "Yedeği kaydet / gönder", "Save / share backup")));
                }
            });
        }

        // Güç tasarrufu modu: ekran yataya döner ve parlaklık kısılır; çıkınca eski haline gelir.
        @JavascriptInterface
        public void setPowerSave(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
                    WindowManager.LayoutParams lp = getWindow().getAttributes();
                    lp.screenBrightness = on ? 0.08f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                    getWindow().setAttributes(lp);
                }
            });
        }

        private void writePng(String name, String b64) throws Exception {
            if (b64 == null || b64.isEmpty()) return;
            int comma = b64.indexOf(',');
            byte[] bytes = Base64.decode(comma >= 0 ? b64.substring(comma + 1) : b64, Base64.DEFAULT);
            FileOutputStream out = new FileOutputStream(new File(getFilesDir(), name));
            try { out.write(bytes); } finally { out.close(); }
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        );

        webView = new WebView(this);
        // Same dark tone as the web splash, so there's no white/stale flash before the page paints
        webView.setBackgroundColor(0xFF1C1712);
        getWindow().getDecorView().setBackgroundColor(0xFF1C1712);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        webView.setWebViewClient(new WebViewClient() {
            // Dış bağlantılar (gizlilik politikası, kaynaklar) tarayıcıda açılır; uygulama sayfası yerinde kalır.
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (!url.startsWith("https://")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url))); } catch (Exception e) { /* tarayıcı yok */ }
                return true;
            }
        });
        settings.setGeolocationEnabled(true);
        // Anlık hava durumu için yaklaşık konum: kullanıcı "Konumumu kullan" deyince sorulur.
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    pendingGeoOrigin = origin;
                    pendingGeoCallback = callback;
                    requestPermissions(new String[] { Manifest.permission.ACCESS_COARSE_LOCATION }, GEO_PERMISSION_REQUEST_CODE);
                } else {
                    callback.invoke(origin, true, false);
                }
            }
        });
        webView.addJavascriptInterface(new StreakBridge(), "AndroidStreakBridge");
        webView.addJavascriptInterface(new NotifyBridge(this), "AndroidNotify");
        billing = new BillingBridge(this, webView);
        webView.addJavascriptInterface(billing, "AndroidBilling");
        ads = new AdsBridge(this, webView);
        webView.addJavascriptInterface(ads, "AndroidAds");
        NotificationHelper.armDaily(this);
        webView.loadUrl("file:///android_asset/index.html");
        setContentView(webView);
        // Android 13+: geri hareketi/tuşu buradan gelir (targetSdk 36'da
        // onBackPressed artık çağrılmıyor, uygulama doğrudan kapanıyordu).
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                new android.window.OnBackInvokedCallback() {
                    @Override
                    public void onBackInvoked() { handleBack(); }
                });
        }
    }

    // Geri tuşu önce web arayüzüne sorulur: pencere kapat, sekmeye dön...
    // Arayüz "geri gidecek yer yok" (false) derse uygulama arka plana alınır.
    private void handleBack() {
        if (webView == null) { moveTaskToBack(true); return; }
        webView.evaluateJavascript(
            "(function(){try{return window.__bdcHandleBack?!!window.__bdcHandleBack():false}catch(e){return false}})()",
            new android.webkit.ValueCallback<String>() {
                @Override
                public void onReceiveValue(String value) {
                    if (!"true".equals(value)) moveTaskToBack(true);
                }
            });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == GEO_PERMISSION_REQUEST_CODE && pendingGeoCallback != null) {
            boolean ok = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            pendingGeoCallback.invoke(pendingGeoOrigin, ok, false);
            pendingGeoCallback = null;
            return;
        }
        if (requestCode == NotifyBridge.PERMISSION_REQUEST_CODE && webView != null) {
            final boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            webView.post(new Runnable() {
                @Override
                public void run() {
                    webView.evaluateJavascript("window.onNativeNotifyPermission && window.onNativeNotifyPermission(" + granted + ")", null);
                }
            });
        }
    }

    // Derin Odak: tell the page when the user leaves the app. Turning the screen
    // off is reported as "not interactive" and does not break deep focus.
    private void reportVisibility(boolean visible) {
        if (webView == null) return;
        boolean interactive = true;
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) interactive = pm.isInteractive();
        } catch (Exception e) { /* keep default */ }
        final String js = "window.onNativeAppVisibility && window.onNativeAppVisibility(" + visible + "," + interactive + ")";
        webView.post(new Runnable() {
            @Override
            public void run() { webView.evaluateJavascript(js, null); }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        inForeground = false;
        reportVisibility(false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        inForeground = true;
        reportVisibility(true);
        if (billing != null) billing.refresh();
    }

    @Override
    protected void onDestroy() {
        // Uygulama kapanırsa telefon "Rahatsız Etmeyin"de kalmasın.
        FocusDnd.off(this);
        if (billing != null) billing.close();
        if (ads != null) ads.close();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }
}
