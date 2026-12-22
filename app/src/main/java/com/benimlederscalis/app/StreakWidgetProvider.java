package com.benimlederscalis.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.view.View;

import java.io.File;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class StreakWidgetProvider extends AppWidgetProvider {
    public static final String PET_NORMAL_FILE = "widget_pet_normal.png";
    public static final String PET_SAD_FILE = "widget_pet_sad.png";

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
        views.setTextViewText(R.id.widgetStreakLabel, capitalize(L.s(context, "gün", "days")));
        views.setTextViewText(R.id.widgetStreakStatus, studiedToday ? L.s(context, "Bugün tamamlandı!", "Done for today!") : (days > 0 ? L.s(context, "Bugün henüz çalışmadın", "Not studied yet today") : L.s(context, "Çalışmaya başla!", "Start studying!")));
        int flameColor = studiedToday ? Color.parseColor("#F59E0B") : Color.parseColor("#9A8F82");
        views.setInt(R.id.widgetStreakFlame, "setColorFilter", flameColor);

        // Current pet: happy after studying today, sad while today is still empty
        File petFile = new File(context.getFilesDir(), studiedToday ? PET_NORMAL_FILE : PET_SAD_FILE);
        if (!petFile.exists()) petFile = new File(context.getFilesDir(), PET_NORMAL_FILE);
        Bitmap pet = petFile.exists() ? BitmapFactory.decodeFile(petFile.getAbsolutePath()) : null;
        if (pet != null) {
            views.setImageViewBitmap(R.id.widgetPetImage, pet);
            views.setViewVisibility(R.id.widgetPetImage, View.VISIBLE);
        } else {
            views.setViewVisibility(R.id.widgetPetImage, View.GONE);
        }
        String petName = prefs.getString("pet_name", null);
        // The pet-name sentences exist only in Turkish and English; others keep the plain status.
        if (petName != null && !petName.isEmpty() && (L.tr(context) || "en".equals(L.lang(context)))) {
            views.setTextViewText(R.id.widgetStreakStatus, studiedToday
                ? petName + L.s(context, " çok mutlu! ✓", " is so happy! ✓")
                : (days > 0 ? petName + L.s(context, " seni bekliyor…", " is waiting for you…") : L.s(context, petName + " ile çalışmaya başla!", "Start studying with " + petName + "!")));
        }

        Intent launchIntent = new Intent(context, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context, 0, launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widgetStreakRoot, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static String capitalize(String s) {
        return s.isEmpty() ? s : s.substring(0, 1).toUpperCase(Locale.ROOT) + s.substring(1);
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
