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
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** أقصى مدة لشاشة البداية إن تأخر الموقع (اتصال بطيء) */
    private static final long SPLASH_MAX_MS = 6000;

    private volatile boolean pageShown = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        long start = SystemClock.elapsedRealtime();
        splash.setKeepOnScreenCondition(
            () -> !pageShown && SystemClock.elapsedRealtime() - start < SPLASH_MAX_MS);

        registerPlugin(AppBridgePlugin.class);
        super.onCreate(savedInstanceState);
        LessonBell.arm(this); // «إيقاف إجباري» للتطبيق يلغي المنبّه
        fitPageToScreen(getBridge().getWebView());

        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                pageShown = true;
            }

            @Override
            public void onReceivedError(WebView webView) {
                pageShown = true;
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
