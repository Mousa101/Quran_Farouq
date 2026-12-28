package com.farouqquran.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Process;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * جرس الحصص: تنبيه بصوت هادئ عند انتهاء الحصة وبداية التالية، ولو كان التطبيق مغلقًا أو الشاشة مطفأة.
 * الموقع يرسل المواعيد القادمة مرتبة [{at, title, text}] (frontend/src/lib/lessonBell.js) فتُحفظ هنا،
 * ويُضبط منبّه واحد للموعد التالي فقط؛ وعند رنينه يُضبط الذي بعده.
 */
public class LessonBell extends BroadcastReceiver {

    private static final String RING = "com.farouqquran.app.LESSON_BELL";
    private static final String EVENTS = "events";
    private static final String LAST = "last"; // آخر موعد رنّ، فلا يرنّ مرتين
    /** أندرويد يثبّت صوت القناة عند إنشائها: غيّر الرقم إن تغيّر الصوت */
    private static final String CHANNELS = "lesson_bell_";
    private static final String CHANNEL = CHANNELS + 2;
    private static final int ID = 7001; // تنبيه واحد: الجديد يحل محل السابق
    /** موعد فات بأكثر من هذا (الهاتف كان مطفأً) لا يرنّ متأخرًا */
    private static final long LATE_MS = 5 * 60 * 1000;
    private static final long[] VIBRATION = {0, 250, 200, 250, 200, 450};

    @Override
    public void onReceive(Context context, Intent intent) {
        if (RING.equals(intent.getAction())) ringDue(context);
        arm(context); // وبعد إعادة تشغيل الهاتف أو تحديث التطبيق أو تغيير الساعة
    }

    static void save(Context context, JSONArray events) {
        prefs(context).edit().putString(EVENTS, events.toString()).apply();
        arm(context);
    }

    /** منبّه للموعد التالي، أو إلغاء المنبّه إن لم يبق موعد. */
    static void arm(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent ring = PendingIntent.getBroadcast(context, 0, new Intent(context, LessonBell.class).setAction(RING),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long now = System.currentTimeMillis();
        JSONArray events = events(context);
        for (int i = 0; i < events.length(); i++) {
            long at = events.optJSONObject(i).optLong("at");
            if (at <= now) continue;
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, ring);
            } else {
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, ring);
            }
            return;
        }
        alarms.cancel(ring);
    }

    private static void ringDue(Context context) {
        long now = System.currentTimeMillis();
        long last = prefs(context).getLong(LAST, 0);
        JSONArray events = events(context);
        JSONObject due = null;
        for (int i = 0; i < events.length(); i++) {
            JSONObject event = events.optJSONObject(i);
            long at = event.optLong("at");
            if (at > now) break;
            if (at > last && now - at <= LATE_MS) due = event;
        }
        if (due == null) return;
        prefs(context).edit().putLong(LAST, due.optLong("at")).apply();
        show(context, due.optString("title"), due.optString("text"));
    }

    static void show(Context context, String title, String text) {
        if (!allowed(context)) return;
        // بالاسم لا بالرقم: القناة تحفظ العنوان، ورقم الملف قد يتغير مع تحديث التطبيق
        Uri sound = Uri.parse("android.resource://" + context.getPackageName() + "/raw/" + context.getResources().getResourceEntryName(R.raw.lesson_bell));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            for (NotificationChannel old : manager.getNotificationChannels()) {
                if (old.getId().startsWith(CHANNELS) && !old.getId().equals(CHANNEL)) manager.deleteNotificationChannel(old.getId());
            }
            NotificationChannel channel = new NotificationChannel(CHANNEL, "جرس الحصص", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("عند انتهاء الحصة وبداية التالية");
            // صوت إشعار لا منبّه: يحترم الوضع الصامت في الهاتف
            channel.setSound(sound, new AudioAttributes.Builder()
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
            channel.setVibrationPattern(VIBRATION);
            channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
            manager.createNotificationChannel(channel);
        }
        PendingIntent openApp = PendingIntent.getActivity(context, 0,
            new Intent(context, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE);
        NotificationManagerCompat.from(context).notify(ID, new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_lesson_bell)
            .setColor(ContextCompat.getColor(context, R.color.colorPrimary))
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setSound(sound)
            .setVibrate(VIBRATION)
            .setAutoCancel(true)
            .setTimeoutAfter(30 * 60 * 1000)
            .setContentIntent(openApp)
            .build());
    }

    /** إشعارات التطبيق مسموحة، ولم يوقف المستخدم «جرس الحصص» وحده من إعدادات الهاتف. */
    static boolean allowed(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        NotificationChannel channel = context.getSystemService(NotificationManager.class).getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    /**
     * هواتف شاومي لا تشغّل تطبيقًا مغلقًا، ولو لمنبّه حان وقته، حتى يفعّل صاحبها له «التشغيل التلقائي».
     * هذا الإذن خاص بشاومي (10008) ولا يعرفه أندرويد، فنقرؤه برقمه.
     */
    static boolean ringsWhenClosed(Context context) {
        if (!"xiaomi".equalsIgnoreCase(Build.MANUFACTURER)) return true;
        try {
            Object mode = AppOpsManager.class.getMethod("checkOpNoThrow", int.class, int.class, String.class)
                .invoke(context.getSystemService(Context.APP_OPS_SERVICE), 10008, Process.myUid(), context.getPackageName());
            return Integer.valueOf(AppOpsManager.MODE_ALLOWED).equals(mode);
        } catch (ReflectiveOperationException e) {
            return true; // تعذّرت معرفته: لا نطلب من المستخدم ما قد يكون فعله
        }
    }

    private static JSONArray events(Context context) {
        try {
            return new JSONArray(prefs(context).getString(EVENTS, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("lesson_bell", Context.MODE_PRIVATE);
    }
}
