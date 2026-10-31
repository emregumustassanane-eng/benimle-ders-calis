package com.benimlederscalis.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class StreakWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId);
        }
    }

    private void updateWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        int days = prefs.getInt("streak_days", 0);
        String lastStudyDate = prefs.getString("last_study_date", null);

        String todayStr = isoDateToday();
        String yesterdayStr = isoDateOffset(-1);

        boolean studiedToday;
        if (lastStudyDate == null) {
            studiedToday = false;
            days = 0;
        } else if (lastStudyDate.equals(todayStr)) {
            studiedToday = true;
        } else if (lastStudyDate.equals(yesterdayStr)) {
            studiedToday = false; // streak still alive, pending today
        } else {
            studiedToday = false;
            days = 0; // missed a full day — streak broken, recomputed independently of the app being opened
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_streak);
        views.setTextViewText(R.id.widgetStreakDays, String.valueOf(days));
        views.setTextViewText(R.id.widgetStreakLabel, "Gün");
        views.setTextViewText(R.id.widgetStreakStatus, studiedToday ? "Bugün tamamlandı!" : (days > 0 ? "Bugün henüz çalışmadın" : "Çalışmaya başla!"));
        int flameColor = studiedToday ? Color.parseColor("#F59E0B") : Color.parseColor("#9A8F82");
        views.setInt(R.id.widgetStreakFlame, "setColorFilter", flameColor);

        Intent launchIntent = new Intent(context, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context, 0, launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widgetStreakRoot, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private String isoDateToday() {
        return isoDateOffset(0);
    }

    private String isoDateOffset(int dayOffset) {
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_YEAR, dayOffset);
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        return sdf.format(cal.getTime());
    }
}
