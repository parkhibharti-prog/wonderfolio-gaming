package com.wonderfoliostudio.puzzles;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;

/** Wonderfolio Brain Games: the tested web game, bundled inside the app so it works fully offline. No ads, no tracking. */
public class MainActivity extends Activity {
  private WebView game;

  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    game = new WebView(this);
    game.setBackgroundColor(0xFFFBF7EE);
    WebSettings s = game.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true); // progress, streaks and badges stay on the phone
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
        .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
    game.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
        return loader.shouldInterceptRequest(req.getUrl());
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
        Uri u = req.getUrl();
        if ("appassets.androidplatform.net".equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { } // email, shop, guides open outside
        return true;
      }
    });
    game.setOnApplyWindowInsetsListener((v, insets) -> {
      v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
      return insets;
    });
    setContentView(game);
    if (state != null) game.restoreState(state);
    else game.loadUrl("https://appassets.androidplatform.net/assets/index.html");
  }

  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); game.saveState(out); }
  @Override public void onBackPressed() { if (game.canGoBack()) game.goBack(); else super.onBackPressed(); }
  @Override protected void onDestroy() { if (game != null) game.destroy(); super.onDestroy(); }
}
