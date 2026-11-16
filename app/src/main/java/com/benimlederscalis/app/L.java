package com.benimlederscalis.app;

import android.content.Context;

import java.util.Locale;

/** Tiny language helper for native text (notifications, widgets). The web side stores the choice via AndroidNotify.setLang. */
public final class L {
    private static final String PREFS = "benimle_ders_calis_notify_prefs";
    private static final String KEY = "app_lang";

    private L() {}

    public static void set(Context ctx, String lang) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, lang).apply();
    }

    public static boolean en(Context ctx) {
        String v = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null);
        if ("tr".equals(v)) return false;
        if ("en".equals(v)) return true;
        return !"tr".equals(Locale.getDefault().getLanguage());
    }

    /** Returns the Turkish or English text depending on the app language. */
    public static String s(Context ctx, String tr, String en) {
        return en(ctx) ? en : tr;
    }
}
