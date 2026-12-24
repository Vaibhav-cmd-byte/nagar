package com.nagar.game;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Shows the game that is packed inside the app, full screen.
 * The packed files answer under the game's own web address, so cities, save codes and links work the same as on the web,
 * and nothing is downloaded to play. What the game can ask of the phone is in Phone, at the end.
 */
public class MainActivity extends Activity {
    private static final String HOST = "vaibhav-cmd-byte.github.io", PATH = "/nagar/", HOME = "https://" + HOST + PATH;
    private static final int NIGHT = 0xFF27384F;
    private FrameLayout root;
    private WebView web;
    private long lastCrash;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = w.getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(p);
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(NIGHT);
        // Full screen windows do not shrink for the keyboard by themselves, and the save code must stay visible while typing
        final int keyboard = (int) (120 * getResources().getDisplayMetrics().density);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int b = Build.VERSION.SDK_INT >= 30 ? in.getInsets(WindowInsets.Type.ime()).bottom : in.getSystemWindowInsetBottom();
            v.setPadding(0, 0, 0, b > keyboard ? b : 0);
            return in;
        });
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        openGame();
    }

    private void openGame() {
        web = new WebView(this);
        web.setBackgroundColor(NIGHT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                    // the cities live here
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        web.addJavascriptInterface(new Phone(), "NagarApp");
        web.setWebViewClient(new Client());
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        web.loadUrl(HOME);
    }

    private static boolean ours(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(PATH);
    }

    private static String type(String f) {
        String e = f.substring(f.lastIndexOf('.') + 1);
        switch (e) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "png": return "image/png";
            case "woff2": return "font/woff2";
            case "webmanifest": return "application/manifest+json";
            default: return "application/octet-stream";
        }
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!ours(u)) return null;                    // the save server and the update check go out as usual
            String f = u.getPath().substring(PATH.length());
            if (f.isEmpty()) f = "index.html";
            String t = type(f);
            try {
                return new WebResourceResponse(t, t.startsWith("text/") ? "utf-8" : null, getAssets().open("game/" + f));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (ours(u)) return false;
            if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (RuntimeException e) { /* no browser on this phone */ }
            return true;
        }

        /** Android stops the game's process when memory runs out. Start it again instead of crashing: the city was saved. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            root.removeView(v);
            v.destroy();
            if (v != web) return true;
            web = null;
            long now = SystemClock.elapsedRealtime();
            if (lastCrash > 0 && now - lastCrash < 30000) finish(); else openGame();
            lastCrash = now;
            return true;
        }
    }

    /* ---------- The phone's own buttons and events ---------- */
    private void back() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript("!!(globalThis.G && G.App && G.App.back())", used -> { if (!"true".equals(used)) moveTaskToBack(true); });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { back(); }               // Android 12 and older

    @Override
    protected void onPause() {
        super.onPause();
        if (web == null) return;
        web.evaluateJavascript("globalThis.G && G.leave && G.leave()", null);      // save the city before anything else can happen
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    @Override
    protected void onDestroy() {
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    /* ---------- What the game may ask for, as NagarApp in js/app.js ---------- */
    private final class Phone {
        @JavascriptInterface
        public int version() { return BuildConfig.VERSION_CODE; }

        @JavascriptInterface
        public void share(String text) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
        }

        /** Puts a photo in the gallery, in an album called Nagar. False when this phone would need to be asked first (Android 9 and older). */
        @JavascriptInterface
        public boolean photo(String name, String base64) {
            if (Build.VERSION.SDK_INT < 29) return false;
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Nagar");
            try {
                Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (u == null) return false;
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(Base64.decode(base64, Base64.DEFAULT)); }
                return true;
            } catch (IOException | RuntimeException e) { return false; }
        }
    }
}
