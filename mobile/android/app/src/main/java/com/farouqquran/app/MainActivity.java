package com.farouqquran.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.ViewGroup.MarginLayoutParams;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.splashscreen.SplashScreenViewProvider;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** أقصى مدة لشاشة البداية إن تأخر الموقع (اتصال بطيء) */
    private static final long SPLASH_MAX_MS = 6000;
    /** مهلة الموقع بعد تحميل الصفحة ليعلن جاهزيته، ثم نكشفها كما هي (مثل رسالة تعذّر التحميل) */
    private static final long READY_WAIT_MS = 2000;

    private static final long SPLASH_DRAW_MS = 1500;

    private volatile boolean pageShown = false;
    private boolean revealed = false;
    private Runnable onRevealed;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        long start = SystemClock.elapsedRealtime();
        splash.setKeepOnScreenCondition(
            () -> !pageShown && SystemClock.elapsedRealtime() - start < SPLASH_MAX_MS);
        splash.setOnExitAnimationListener(this::leaveSplash);

        registerPlugin(AppBridgePlugin.class);
        super.onCreate(savedInstanceState);
        LessonBell.arm(this); // «إيقاف إجباري» للتطبيق يلغي المنبّه
        fitPageToScreen(getBridge().getWebView());

        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                String url = webView.getUrl();
                boolean offline = url != null && url.endsWith("/offline.html");
                webView.postDelayed(() -> pageShown = true, offline ? 0 : READY_WAIT_MS);
            }
        });

        // روابط تنزيل مباشرة (ليست blob): يتولاها متصفح الهاتف
        getBridge().getWebView().setDownloadListener((url, agent, disposition, mime, length) -> {
            if (!url.startsWith("http")) return;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (ActivityNotFoundException ignored) {
                // لا متصفح على الجهاز
            }
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                goBack();
            }
        });
    }

    /**
     * يستدعيها الموقع عند جاهزية أول شاشة (AppBridge.ready)، فلا تظهر دائرة تحميل بين الشعار والرئيسية.
     * then: عند انكشاف الصفحة فعلًا، فتبدأ حركتها أمام المستخدم لا خلف الشعار.
     */
    void showPage(Runnable then) {
        runOnUiThread(() -> {
            pageShown = true;
            if (revealed) { // إعادة تحميل الصفحة والتطبيق مفتوح
                then.run();
                return;
            }
            onRevealed = then;
            // قد يفتح النظام التطبيق بلا شاشة بداية (عودة من الخلفية بعد إغلاقه): لا ننتظر نهايتها
            afterDraw(() -> getBridge().getWebView().postDelayed(this::reveal, 500));
        });
    }

    private void reveal() {
        revealed = true;
        if (onRevealed != null) onRevealed.run();
        onRevealed = null;
    }

    /** بعد أن تُرسم الصفحة ويمر عُشر ثانية بلا إطار متأخر */
    private void afterDraw(Runnable action) {
        WebView page = getBridge().getWebView();
        Runnable watch = new Runnable() {
            private long last = 0;
            private long smoothSince = 0;

            @Override
            public void run() {
                long now = SystemClock.uptimeMillis();
                if (now - last > 50) smoothSince = now;
                last = now;
                if (now - smoothSince >= 120) {
                    action.run();
                    return;
                }
                page.invalidate();
                page.postOnAnimation(this);
            }
        };
        page.postVisualStateCallback(0, new WebView.VisualStateCallback() {
            @Override
            public void onComplete(long requestId) {
                page.postOnAnimation(watch);
            }
        });
    }

    /**
     * رسم الصفحة لأول مرة يشغل الجهاز لحظة، فلو بدأ التلاشي معه لتجمّد في منتصفه.
     * ننتظر حتى تُرسم خلف الشعار (بحد أقصى SPLASH_DRAW_MS) ثم نكشفها.
     */
    private void leaveSplash(SplashScreenViewProvider splash) {
        Runnable leave = new Runnable() {
            private boolean done = false;

            @Override
            public void run() {
                if (done) return;
                done = true;
                fadeOut(splash);
            }
        };
        afterDraw(leave);
        getBridge().getWebView().postDelayed(leave, SPLASH_DRAW_MS);
    }

    /** يقترب الشعار ويتلاشى كاشفًا الصفحة خلفه */
    private void fadeOut(SplashScreenViewProvider splash) {
        reveal();
        try {
            splash.getIconView().animate().scaleX(1.25f).scaleY(1.25f).alpha(0f).setDuration(260).start();
        } catch (RuntimeException ignored) {
            // بعض الأجهزة تفتح التطبيق بلا شعار
        }
        splash.getView().animate().alpha(0f).setStartDelay(80).setDuration(300).withEndAction(splash::remove).start();
    }

    /**
     * الصفحة بين شريطي النظام، وفوق لوحة المفاتيح عند ظهورها حتى يبقى حقل الكتابة ظاهرًا.
     * (Capacitor يحسب شريطي النظام فقط، لذلك adjustMarginsForEdgeToEdge معطّل في الإعدادات)
     */
    private void fitPageToScreen(WebView page) {
        ViewCompat.setOnApplyWindowInsetsListener(page, (view, insets) -> {
            Insets bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            int keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            MarginLayoutParams margins = (MarginLayoutParams) view.getLayoutParams();
            margins.setMargins(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard));
            view.setLayoutParams(margins);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(page);
    }

    /**
     * زر الرجوع: الموقع أولًا (يغلق النافذة أو القائمة المفتوحة، أو يرجع صفحة)، ومن الرئيسية يخرج للخلفية.
     * صفحة «لا يوجد اتصال» لا تعرّف __nativeBack فتخرج مباشرة.
     */
    private void goBack() {
        getBridge().getWebView().evaluateJavascript(
            "window.__nativeBack ? window.__nativeBack() : 'exit'",
            result -> {
                if (!"\"handled\"".equals(result)) moveTaskToBack(true);
            });
    }
}
