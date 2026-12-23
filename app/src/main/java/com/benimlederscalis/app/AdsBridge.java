package com.benimlederscalis.app;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.android.libraries.ads.mobile.sdk.MobileAds;
import com.google.android.libraries.ads.mobile.sdk.common.AdRequest;
import com.google.android.libraries.ads.mobile.sdk.common.AgeRestrictedTreatment;
import com.google.android.libraries.ads.mobile.sdk.common.FullScreenContentError;
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError;
import com.google.android.libraries.ads.mobile.sdk.common.PreloadCallback;
import com.google.android.libraries.ads.mobile.sdk.common.PreloadConfiguration;
import com.google.android.libraries.ads.mobile.sdk.common.RequestConfiguration;
import com.google.android.libraries.ads.mobile.sdk.common.ResponseInfo;
import com.google.android.libraries.ads.mobile.sdk.initialization.InitializationConfig;
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAd;
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAdEventCallback;
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAdPreloader;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

import org.json.JSONObject;

/**
 * Rewarded ads (AdMob) for js/play_tickets.js AD_SERVICE. Every showRewarded(placement)
 * is answered exactly once with window.onRewardedAdResult(placement, rewarded, unavailable).
 *
 * Nothing is requested from the ad network before the consent state allows it. Where
 * consent is needed (EEA/UK/CH) the form opens on the first ad tap, not at app start.
 * All fields are touched on the main thread only; SDK callbacks are posted back to it.
 */
public final class AdsBridge {
    private static final String TAG = "BdcAds";
    private static final long LOAD_TIMEOUT_MS = 15000;

    private final Activity activity;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final String appId, unitId;
    private final ConsentInformation consent;
    private boolean starting, started, closed, showing;
    private String waiting; // placement whose ad is still loading
    private final Runnable timeout = () -> {
        Log.i(TAG, "no ad in time");
        fail();
    };

    AdsBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        appId = activity.getString(R.string.admob_app_id);
        unitId = activity.getString(R.string.admob_rewarded_id);
        consent = UserMessagingPlatform.getConsentInformation(activity);
        updateConsent(null);
    }

    // ---- called from the page -------------------------------------------------
    @JavascriptInterface
    public void showRewarded(final String placement) {
        main.post(() -> {
            if (closed) return;
            if (waiting != null || showing) { result(placement, false, true); return; }
            waiting = placement;
            if (started) { tryShow(); return; }
            if (consent.canRequestAds()) { start(); armTimeout(); return; }
            // First launch without a network, or consent not given yet.
            updateConsent(() -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, err -> {
                if (err != null) Log.i(TAG, "consent form: " + err.getMessage());
                if (closed || waiting == null) return;
                if (consent.canRequestAds()) { start(); armTimeout(); } else fail();
            }));
        });
    }

    /** True where users must be able to change their ad consent later (settings row). */
    @JavascriptInterface
    public boolean privacyOptionsRequired() {
        return consent.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    @JavascriptInterface
    public void showPrivacyOptions() {
        main.post(() -> {
            if (!closed) UserMessagingPlatform.showPrivacyOptionsForm(activity, err -> { });
        });
    }

    // ---- called from MainActivity ---------------------------------------------
    void close() {
        closed = true;
        main.removeCallbacks(timeout);
        if (started) RewardedAdPreloader.destroy(unitId);
    }

    // ---- internals --------------------------------------------------------------
    private void updateConsent(final Runnable then) {
        consent.requestConsentInfoUpdate(activity, new ConsentRequestParameters.Builder().build(),
            () -> {
                if (closed) return;
                if (consent.canRequestAds()) start();
                if (then != null) then.run();
            },
            err -> {
                Log.i(TAG, "consent info: " + err.getMessage());
                if (closed) return;
                // Offline: last session's answer still counts.
                if (consent.canRequestAds()) start();
                if (then != null) then.run();
            });
        if (consent.canRequestAds()) start();
    }

    private void start() {
        if (starting) return;
        starting = true;
        // The audience is 13+, so everyone gets the teen protections and only
        // general-audience ads. Location permission is for the weather, not ads.
        final RequestConfiguration rc = new RequestConfiguration.Builder()
            .setAgeRestrictedTreatment(AgeRestrictedTreatment.TEEN)
            .setMaxAdContentRating(RequestConfiguration.MaxAdContentRating.MAX_AD_CONTENT_RATING_G)
            .setCoarseLocationCollectionEnabled(false)
            .build();
        new Thread(() -> {
            try {
                MobileAds.initialize(activity.getApplicationContext(),
                    new InitializationConfig.Builder(appId).setRequestConfiguration(rc).build(), status -> { });
            } catch (Exception e) {
                Log.w(TAG, "init failed", e);
                main.post(() -> { starting = false; fail(); });
                return;
            }
            main.post(this::preload);
        }).start();
    }

    private void preload() {
        if (closed) return;
        started = true;
        RewardedAdPreloader.start(unitId, new PreloadConfiguration(new AdRequest.Builder(unitId).build(), 1), new PreloadCallback() {
            @Override
            public void onAdPreloaded(String id, ResponseInfo info) {
                main.post(() -> { if (!closed && waiting != null && !showing) tryShow(); });
            }
            @Override
            public void onAdsExhausted(String id) { }
            @Override
            public void onAdFailedToPreload(String id, LoadAdError e) { Log.i(TAG, "load: " + e.getMessage()); }
        });
    }

    private void tryShow() {
        final RewardedAd ad = RewardedAdPreloader.pollAd(unitId);
        if (ad == null) { armTimeout(); return; }
        main.removeCallbacks(timeout);
        final String placement = waiting;
        final boolean[] earned = { false };
        waiting = null;
        showing = true;
        ad.setAdEventCallback(new RewardedAdEventCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                main.post(() -> { showing = false; result(placement, earned[0], false); });
            }
            @Override
            public void onAdFailedToShowFullScreenContent(FullScreenContentError e) {
                Log.i(TAG, "show: " + e.getMessage());
                main.post(() -> { showing = false; result(placement, false, true); });
            }
        });
        ad.show(activity, item -> main.post(() -> earned[0] = true));
    }

    private void armTimeout() {
        main.removeCallbacks(timeout);
        main.postDelayed(timeout, LOAD_TIMEOUT_MS);
    }

    private void fail() {
        main.removeCallbacks(timeout);
        String p = waiting;
        waiting = null;
        if (p != null) result(p, false, true);
    }

    private void result(String placement, boolean rewarded, boolean unavailable) {
        if (closed) return;
        web.evaluateJavascript("window.onRewardedAdResult && window.onRewardedAdResult("
            + JSONObject.quote(placement) + "," + rewarded + "," + unavailable + ")", null);
    }
}
