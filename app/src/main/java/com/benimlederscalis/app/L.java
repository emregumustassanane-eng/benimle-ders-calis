package com.benimlederscalis.app;

import android.content.Context;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Locale;

/**
 * Language helper for native text (notifications, widgets). The web side stores
 * the choice via AndroidNotify.setLang. Languages other than Turkish/English use
 * the web dictionaries (assets/js/i18n/xx.js, Turkish text -> translation); a
 * missing text falls back to English.
 */
public final class L {
    private static final String PREFS = "benimle_ders_calis_notify_prefs";
    private static final String KEY = "app_lang";
    private static String dictLang;
    private static JSONObject dict;

    private L() {}

    public static void set(Context ctx, String lang) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, lang).apply();
    }

    public static String lang(Context ctx) {
        String v = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null);
        return v != null ? v : Locale.getDefault().getLanguage();
    }

    public static boolean tr(Context ctx) { return "tr".equals(lang(ctx)); }

    /** Turkish, English or dictionary text depending on the app language. */
    public static String s(Context ctx, String tr, String en) {
        String lang = lang(ctx);
        if ("tr".equals(lang)) return tr;
        if ("en".equals(lang)) return en;
        JSONObject d = dict(ctx, lang);
        return d == null ? en : d.optString(tr, en);
    }

    /** Same as s(), with every {#} replaced by the number. */
    public static String n(Context ctx, String tr, String en, int number) {
        return s(ctx, tr, en).replace("{#}", String.valueOf(number));
    }

    private static synchronized JSONObject dict(Context ctx, String lang) {
        if (lang.equals(dictLang)) return dict;
        dictLang = lang;
        dict = null;
        if (!lang.matches("[a-z]{2}")) return null;
        try (InputStream in = ctx.getAssets().open("js/i18n/" + lang + ".js")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int r;
            while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
            String js = out.toString("UTF-8");
            // "// yorum {#}\nwindow.I18N_DICT = {...};"
            dict = new JSONObject(js.substring(js.indexOf("= {") + 2, js.lastIndexOf('}') + 1));
        } catch (Exception e) {
            // Unsupported language: English is used
        }
        return dict;
    }
}
