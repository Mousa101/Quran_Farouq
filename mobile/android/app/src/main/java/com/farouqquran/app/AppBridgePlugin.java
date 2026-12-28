package com.farouqquran.app;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;

import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * ما لا يستطيعه الموقع داخل WebView: حفظ الملفات في «التنزيلات» وفتحها ومشاركتها، والطباعة،
 * ولون شريطي النظام، وجرس الحصص. يستدعيه الموقع من frontend/src/lib/nativeApp.js و lessonBell.js.
 */
@CapacitorPlugin(name = "AppBridge",
    permissions = @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }))
public class AppBridgePlugin extends Plugin {

    /** أول شاشة جاهزة: تنتهي شاشة البداية، ويُجاب الموقع عند انكشافه */
    @PluginMethod
    public void ready(PluginCall call) {
        ((MainActivity) getActivity()).showPage(call::resolve);
    }

    @PluginMethod
    public void saveFile(PluginCall call) {
        String name = safeName(call.getString("name", "ملف"));
        String data = call.getString("data");
        if (data == null || data.isEmpty()) {
            call.reject("الملف فارغ");
            return;
        }
        String mime = mimeOf(name, call.getString("mime"));
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            Uri uri = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? saveToDownloads(name, mime, bytes)
                : saveToAppFolder(name, bytes);
            JSObject result = new JSObject();
            result.put("uri", uri.toString());
            result.put("name", name);
            result.put("mime", mime);
            call.resolve(result);
        } catch (IllegalArgumentException | IOException e) {
            call.reject("تعذّر حفظ الملف", e);
        }
    }

    @PluginMethod
    public void openFile(PluginCall call) {
        Uri uri = ownUri(call);
        if (uri == null) return;
        Intent view = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, call.getString("mime", "*/*"))
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        JSObject result = new JSObject();
        try {
            getActivity().startActivity(view);
            result.put("opened", true);
        } catch (ActivityNotFoundException e) {
            // لا يوجد برنامج يفتح هذا النوع (مثل Excel) — يعرض الموقع المشاركة بدل الفتح
            result.put("opened", false);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void shareFile(PluginCall call) {
        Uri uri = ownUri(call);
        if (uri == null) return;
        Intent send = new Intent(Intent.ACTION_SEND)
            .setType(call.getString("mime", "*/*"))
            .putExtra(Intent.EXTRA_STREAM, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri(null, uri));
        getActivity().startActivity(Intent.createChooser(send, call.getString("name", "")));
        call.resolve();
    }

    @PluginMethod
    public void print(PluginCall call) {
        String title = safeName(call.getString("title", "طباعة"));
        getActivity().runOnUiThread(() -> {
            WebView webView = getBridge().getWebView();
            PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            manager.print(title, webView.createPrintDocumentAdapter(title),
                new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            call.resolve();
        });
    }

    /** مواعيد جرس الحصص القادمة مرتبة، تحل محل السابقة. قائمة فارغة توقفه. */
    @PluginMethod
    public void setLessonBell(PluginCall call) {
        LessonBell.save(getContext(), call.getArray("events", new JSArray()));
        call.resolve();
    }

    /** يرنّ الآن، ليسمع المشرف الصوت. */
    @PluginMethod
    public void tryLessonBell(PluginCall call) {
        LessonBell.show(getContext(), call.getString("title", ""), call.getString("text", ""));
        call.resolve();
    }

    /** allowed: الإشعارات مسموحة. whenClosed: يرنّ والتطبيق مغلق. ask: يسأل المستخدم عن الإشعارات إن لم يُسأل (أندرويد 13+). */
    @PluginMethod
    public void lessonBellState(PluginCall call) {
        boolean ask = Boolean.TRUE.equals(call.getBoolean("ask", false));
        if (ask && !LessonBell.allowed(getContext()) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requestPermissionForAlias("notifications", call, "lessonBellAnswered");
        } else {
            lessonBellAnswered(call);
        }
    }

    @PermissionCallback
    private void lessonBellAnswered(PluginCall call) {
        call.resolve(new JSObject()
            .put("allowed", LessonBell.allowed(getContext()))
            .put("whenClosed", LessonBell.ringsWhenClosed(getContext())));
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent settings = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        getActivity().startActivity(settings);
        call.resolve();
    }

    /** قائمة «التشغيل التلقائي» في هواتف شاومي */
    @PluginMethod
    public void openAutoStartSettings(PluginCall call) {
        try {
            getActivity().startActivity(new Intent("miui.intent.action.OP_AUTO_START").addCategory(Intent.CATEGORY_DEFAULT));
        } catch (ActivityNotFoundException | SecurityException e) {
            getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        }
        call.resolve();
    }

    /** لون المنطقة خلف شريط الحالة وشريط التنقل، ليتبع الوضع الداكن/الفاتح في الموقع. */
    @PluginMethod
    public void setBars(PluginCall call) {
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", true));
        int color;
        try {
            color = Color.parseColor(call.getString("color", "#020817"));
        } catch (IllegalArgumentException e) {
            call.reject("لون غير صالح", e);
            return;
        }
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            View decor = window.getDecorView();
            decor.setBackgroundColor(color);
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                window.setStatusBarColor(color);
                window.setNavigationBarColor(color);
            }
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, decor);
            bars.setAppearanceLightStatusBars(!dark);
            bars.setAppearanceLightNavigationBars(!dark);
            call.resolve();
        });
    }

    /** لا نفتح أو نشارك إلا ملفًا بعنوان content:// (ما حفظه التطبيق)، لا مسارات ملفات عشوائية. */
    private Uri ownUri(PluginCall call) {
        String value = call.getString("uri");
        Uri uri = value == null ? null : Uri.parse(value);
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
            call.reject("ملف غير صالح");
            return null;
        }
        return uri;
    }

    @androidx.annotation.RequiresApi(Build.VERSION_CODES.Q)
    private Uri saveToDownloads(String name, String mime, byte[] bytes) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, name);
        values.put(MediaStore.Downloads.MIME_TYPE, mime);
        values.put(MediaStore.Downloads.RELATIVE_PATH,
            Environment.DIRECTORY_DOWNLOADS + "/" + getContext().getString(R.string.app_name));
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("MediaStore رفض إنشاء الملف");
        try (OutputStream out = resolver.openOutputStream(uri)) {
            if (out == null) throw new IOException("تعذّر فتح الملف للكتابة");
            out.write(bytes);
        } catch (IOException e) {
            resolver.delete(uri, null, null);
            throw e;
        }
        values.clear();
        values.put(MediaStore.Downloads.IS_PENDING, 0);
        resolver.update(uri, values, null, null);
        return uri;
    }

    private Uri saveToAppFolder(String name, byte[] bytes) throws IOException {
        File dir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) throw new IOException("ذاكرة الهاتف غير متاحة");
        File file = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
    }

    private static String safeName(String name) {
        String clean = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        return clean.isEmpty() || clean.startsWith(".") ? "ملف" + clean : clean;
    }

    private static String mimeOf(String name, String given) {
        int dot = name.lastIndexOf('.');
        if (dot >= 0) {
            String byName = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(dot + 1).toLowerCase());
            if (byName != null) return byName;
        }
        return given == null || given.isEmpty() ? "application/octet-stream" : given;
    }
}
