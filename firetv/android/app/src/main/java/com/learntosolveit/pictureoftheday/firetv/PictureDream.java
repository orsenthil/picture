package com.learntosolveit.pictureoftheday.firetv;

import android.graphics.Bitmap;
import android.os.Handler;
import android.os.Looper;
import android.service.dreams.DreamService;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * The same slideshow as the app, as a screensaver ("Dream"). The TV starts it when it is idle and any
 * remote key ends it. It is not interactive: the page just plays the slideshow.
 *
 * Fire TV's Settings only list Amazon's own screensavers, so it is switched on from a computer, once:
 *   adb shell settings put secure screensaver_components com.learntosolveit.pictureoftheday.firetv/.PictureDream
 * (see firetv/README.md).
 */
public class PictureDream extends DreamService {
    private static final long RETRY_DELAY_MS = 30_000;

    private WebView webView;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable retry = () -> {
        if (webView != null) webView.loadUrl(BuildConfig.START_URL);
    };

    @Override
    public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setInteractive(false);   // any key or touch wakes the TV; the page needs no input
        setFullscreen(true);
        setScreenBright(true);

        webView = new WebView(this);
        webView.setBackgroundColor(0xFF000000);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setUserAgentString(MainActivity.plainChromeUserAgent(settings.getUserAgentString()));
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                handler.removeCallbacks(retry);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                // No network: stay black and try again later instead of showing an error screen
                if (request.isForMainFrame()) handler.postDelayed(retry, RETRY_DELAY_MS);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;   // never navigate away from the slideshow page
            }
        });
        setContentView(webView);
        webView.loadUrl(BuildConfig.START_URL);
    }

    @Override
    public void onDetachedFromWindow() {
        handler.removeCallbacks(retry);
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDetachedFromWindow();
    }
}
