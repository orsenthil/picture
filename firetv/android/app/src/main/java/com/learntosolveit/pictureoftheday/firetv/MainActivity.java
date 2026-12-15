package com.learntosolveit.pictureoftheday.firetv;

import android.app.Activity;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;

/**
 * Shows the Picture of the Day site in TV mode (see ui/js/tv-mode.js) full screen.
 * All the TV behaviour (slideshow, remote keys, settings) lives in the web page; this app only
 * hosts it, handles Back, and shows a retry screen when there is no network.
 */
public class MainActivity extends Activity {
    private static final long RETRY_DELAY_MS = 30_000;

    private WebView webView;
    private View errorView;
    private Button retryButton;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable autoRetry = this::loadPage;
    private boolean pageFailed;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        webView = findViewById(R.id.webview);
        errorView = findViewById(R.id.error_view);
        retryButton = findViewById(R.id.retry_button);
        retryButton.setOnClickListener(v -> loadPage());

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);                   // the page keeps its settings in localStorage
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // Wikimedia answers 403 (so Wikipedia pictures never load) to the stock WebView user agent,
        // which carries the device model and "Build/..." and the "wv" marker. Present plain Android Chrome.
        // The page is opened with ?tv=1, so TV mode does not depend on the Fire TV model in the user agent.
        settings.setUserAgentString(plainChromeUserAgent(settings.getUserAgentString()));
        webView.setBackgroundColor(0xFF000000);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                pageFailed = false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!pageFailed) showPage();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                // Only a failure of the page itself matters; a missing picture is handled by the page
                if (request.isForMainFrame()) showError();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Stay on our own site; never navigate away to other pages
                return !isOurSite(request.getUrl());
            }
        });

        if (savedInstanceState == null) {
            loadPage();
        } else {
            webView.restoreState(savedInstanceState);
        }
    }

    /** "Mozilla/5.0 (Linux; Android 9; AFTGAZL Build/X; wv) ... Version/4.0 Chrome/138 ..." -> a plain Android Chrome one. */
    static String plainChromeUserAgent(String stock) {
        return stock.replaceAll("\\(Linux; Android (\\d+)[^)]*\\)", "(Linux; Android $1)")
                .replace(" Version/4.0", "");
    }

    private boolean isOurSite(Uri uri) {
        Uri start = Uri.parse(BuildConfig.START_URL);
        return "https".equals(uri.getScheme()) && start.getHost() != null
                && start.getHost().equalsIgnoreCase(uri.getHost());
    }

    private void loadPage() {
        handler.removeCallbacks(autoRetry);
        webView.loadUrl(BuildConfig.START_URL);
    }

    private void showPage() {
        handler.removeCallbacks(autoRetry);
        errorView.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
        webView.requestFocus();
    }

    private void showError() {
        pageFailed = true;
        webView.setVisibility(View.INVISIBLE);
        errorView.setVisibility(View.VISIBLE);
        retryButton.requestFocus();
        handler.removeCallbacks(autoRetry);
        handler.postDelayed(autoRetry, RETRY_DELAY_MS);
    }

    /** Back first closes the page's settings panel; only when nothing was open does the app exit. */
    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && event.getRepeatCount() == 0) {
            if (errorView.getVisibility() == View.VISIBLE) {
                finish();
                return true;
            }
            webView.evaluateJavascript(
                    "(window.tvHandleBack ? window.tvHandleBack() : false)",
                    value -> {
                        if (!"true".equals(value)) finish();
                    });
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
    }

    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(autoRetry);
        webView.destroy();
        super.onDestroy();
    }
}
