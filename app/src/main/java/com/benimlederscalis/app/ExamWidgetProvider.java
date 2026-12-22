package com.benimlederscalis.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

import java.text.DateFormat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/**
 * "Sınav Geri Sayımı" home-screen widget: the main exam goal, how many days are
 * left and today's progress toward the daily study target. The web app sends
 * the goal through AndroidStreakBridge.syncExam(); the day count is recomputed
 * here on every update, so it stays right even if the app isn't opened.
 */
public class ExamWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) updateWidget(context, manager, id);
    }

    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ExamWidgetProvider.class));
        for (int id : ids) updateWidget(context, manager, id);
    }

    static void updateWidget(Context context, AppWidgetManager manager, int widgetId) {
        SharedPreferences prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        String name = prefs.getString("exam_name", "");
        String date = prefs.getString("exam_date", "");
        int targetMin = prefs.getInt("exam_daily_min", 0);
        int todayMin = prefs.getInt("exam_today_min", 0);
        String todayIso = prefs.getString("exam_today_iso", "");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_exam);
        String today = isoToday();
        if (!today.equals(todayIso)) todayMin = 0; // a new day started since the last sync

        if (name == null || name.isEmpty() || date == null || date.isEmpty()) {
            views.setTextViewText(R.id.examWidgetDays, "🎯");
            views.setTextViewText(R.id.examWidgetDaysLabel, "");
            views.setTextViewText(R.id.examWidgetName, L.s(context, "Sınav hedefi ekle", "Add an exam goal"));
            views.setTextViewText(R.id.examWidgetDate, L.s(context, "YKS, KPSS, vize, final…", "Midterms, finals, SAT…"));
            views.setViewVisibility(R.id.examWidgetProgress, View.GONE);
            views.setTextViewText(R.id.examWidgetToday, L.s(context, "Uygulamada 🎯 Sınavlarım", "In the app: 🎯 My Exams"));
        } else {
            long days = daysUntil(date);
            if (days < 0) {
                views.setTextViewText(R.id.examWidgetDays, "✓");
                views.setTextViewText(R.id.examWidgetDaysLabel, L.s(context, "bitti", "done"));
            } else if (days == 0) {
                views.setTextViewText(R.id.examWidgetDays, "🔥");
                views.setTextViewText(R.id.examWidgetDaysLabel, L.s(context, "BUGÜN", "TODAY"));
            } else {
                views.setTextViewText(R.id.examWidgetDays, String.valueOf(days));
                views.setTextViewText(R.id.examWidgetDaysLabel, L.s(context, "gün", "days"));
            }
            views.setTextViewText(R.id.examWidgetName, name);
            views.setTextViewText(R.id.examWidgetDate, prettyDate(context, date));
            int target = Math.max(1, targetMin);
            views.setViewVisibility(R.id.examWidgetProgress, View.VISIBLE);
            views.setProgressBar(R.id.examWidgetProgress, 100, Math.min(100, todayMin * 100 / target), false);
            views.setTextViewText(R.id.examWidgetToday, todayMin >= target
                ? L.s(context, "Bugünkü hedef tamam ✓", "Today's goal done ✓") + " " + fmt(context, todayMin)
                : L.s(context, "Bugün", "Today") + " " + fmt(context, todayMin) + " / " + fmt(context, target));
        }

        Intent launch = new Intent(context, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(context, 1, launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.examWidgetRoot, pi);
        manager.updateAppWidget(widgetId, views);
    }

    private static String fmt(Context ctx, int min) {
        int h = min / 60, m = min % 60;
        String dk = L.n(ctx, "{#} dk", "{#} min", m), sa = L.n(ctx, "{#} sa", "{#} h", h);
        if (h == 0) return dk;
        return m == 0 ? sa : sa + " " + dk;
    }

    private static String isoToday() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private static long daysUntil(String iso) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            Date target = f.parse(iso);
            Date today = f.parse(isoToday());
            if (target == null || today == null) return 0;
            return Math.round((target.getTime() - today.getTime()) / (double) TimeUnit.DAYS.toMillis(1));
        } catch (Exception e) {
            return 0;
        }
    }

    private static String prettyDate(Context ctx, String iso) {
        try {
            Date d = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(iso);
            Calendar c = Calendar.getInstance();
            if (d != null) c.setTime(d);
            if (L.tr(ctx)) return new SimpleDateFormat("d MMMM yyyy, EEEE", new Locale("tr", "TR")).format(c.getTime());
            Locale loc = "en".equals(L.lang(ctx)) ? Locale.US : new Locale(L.lang(ctx));
            return DateFormat.getDateInstance(DateFormat.FULL, loc).format(c.getTime());
        } catch (Exception e) {
            return iso;
        }
    }
}
