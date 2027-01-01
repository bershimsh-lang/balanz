package com.trainerlog.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import java.util.Calendar;

/** תזכורת יומית בשעה קבועה, גם כשהאפליקציה סגורה ואחרי הפעלה מחדש של הטלפון. */
public class Reminders extends BroadcastReceiver {
  static final String CHANNEL = "daily";
  private static final String PREFS = "reminder";
  private static final String FIRE = "com.trainerlog.app.REMINDER";

  static void save(Context c, boolean on, int hour, int minute, String days, String title, String body) {
    c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        .putBoolean("on", on).putInt("h", hour).putInt("m", minute)
        .putString("days", days).putString("title", title).putString("body", body).apply();
  }

  private static PendingIntent alarmIntent(Context c) {
    Intent i = new Intent(c, Reminders.class).setAction(FIRE);
    return PendingIntent.getBroadcast(c, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  static void cancel(Context c) {
    c.getSystemService(AlarmManager.class).cancel(alarmIntent(c));
  }

  /** קובע את ההתראה הבאה ביום שמסומן ברשימה */
  static void scheduleNext(Context c) {
    SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    if (!p.getBoolean("on", false)) { cancel(c); return; }
    String days = p.getString("days", "");
    if (days.isEmpty()) { cancel(c); return; }
    Calendar t = Calendar.getInstance();
    t.set(Calendar.HOUR_OF_DAY, p.getInt("h", 17));
    t.set(Calendar.MINUTE, p.getInt("m", 0));
    t.set(Calendar.SECOND, 0);
    t.set(Calendar.MILLISECOND, 0);
    if (t.getTimeInMillis() <= System.currentTimeMillis()) t.add(Calendar.DAY_OF_YEAR, 1);
    for (int k = 0; k < 8; k++) {
      int dow = t.get(Calendar.DAY_OF_WEEK) - 1; // 0 = ראשון
      if (("," + days + ",").contains("," + dow + ",")) break;
      t.add(Calendar.DAY_OF_YEAR, 1);
    }
    AlarmManager am = c.getSystemService(AlarmManager.class);
    PendingIntent pi = alarmIntent(c);
    if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), pi);
    } else {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), pi);
    }
  }

  @Override
  public void onReceive(Context c, Intent intent) {
    String a = intent.getAction();
    if (FIRE.equals(a)) {
      SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
      Intent open = new Intent(c, MainActivity.class).putExtra("add", true)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
      PendingIntent pi = PendingIntent.getActivity(c, 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
      Notification n = new Notification.Builder(c, CHANNEL)
          .setSmallIcon(android.R.drawable.ic_popup_reminder)
          .setContentTitle(p.getString("title", "BALANZ"))
          .setContentText(p.getString("body", ""))
          .setAutoCancel(true)
          .setContentIntent(pi)
          .build();
      c.getSystemService(NotificationManager.class).notify(100, n);
    }
    // אחרי התראה, הפעלה מחדש של הטלפון או שינוי שעון – קובעים את הפעם הבאה
    scheduleNext(c);
  }
}
