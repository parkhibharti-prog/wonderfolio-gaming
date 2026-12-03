package com.wonderfoliostudio.puzzles;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.annotation.NonNull;
import androidx.webkit.WebViewAssetLoader;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Brain Games: the tested web game bundled in the app (works offline).
 * Ads: one interstitial after the daily set (max once a day, decided by the game), and an opt-in rewarded ad for a hint.
 * Google's UMP consent form runs first; no ad is requested until consent allows it.
 */
public class MainActivity extends Activity {
  private WebView game;
  private ConsentInformation consent;
  private final AtomicBoolean adsReady = new AtomicBoolean(false);
  private InterstitialAd interstitial;
  private RewardedAd rewarded;

  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    game = new WebView(this);
    game.setBackgroundColor(0xFFFBF7EE);
    WebSettings s = game.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
        .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
    game.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) { return loader.shouldInterceptRequest(req.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
        Uri u = req.getUrl();
        if ("appassets.androidplatform.net".equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
        return true;
      }
    });
    game.addJavascriptInterface(new AdBridge(), "WonderfolioAds");
    game.setOnApplyWindowInsetsListener((v, insets) -> {
      v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
      return insets;
    });
    setContentView(game);
    if (state != null) game.restoreState(state);
    else game.loadUrl("https://appassets.androidplatform.net/assets/index.html");
    startConsentThenAds();
  }

  private void startConsentThenAds() {
    consent = UserMessagingPlatform.getConsentInformation(this);
    consent.requestConsentInfoUpdate(this, new ConsentRequestParameters.Builder().build(),
        () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(this, err -> initAdsIfAllowed()),
        err -> initAdsIfAllowed());
    if (consent.canRequestAds()) initAdsIfAllowed();
  }

  private void initAdsIfAllowed() {
    if (!consent.canRequestAds() || adsReady.getAndSet(true)) return;
    new Thread(() -> MobileAds.initialize(this, st -> runOnUiThread(() -> { loadInterstitial(); loadRewarded(); }))).start();
  }

  private void loadInterstitial() {
    InterstitialAd.load(this, BuildConfig.AD_INTERSTITIAL, new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
      @Override public void onAdLoaded(@NonNull InterstitialAd ad) { interstitial = ad; }
      @Override public void onAdFailedToLoad(@NonNull LoadAdError e) { interstitial = null; }
    });
  }

  private void loadRewarded() {
    RewardedAd.load(this, BuildConfig.AD_REWARDED, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
      @Override public void onAdLoaded(@NonNull RewardedAd ad) { rewarded = ad; }
      @Override public void onAdFailedToLoad(@NonNull LoadAdError e) { rewarded = null; }
    });
  }

  private void js(String code) { runOnUiThread(() -> game.evaluateJavascript(code, null)); }

  /** Called from the game (window.WonderfolioAds). */
  private class AdBridge {
    @JavascriptInterface public boolean available() { return adsReady.get(); }

    @JavascriptInterface public void showInterstitial() {
      runOnUiThread(() -> {
        InterstitialAd ad = interstitial;
        if (ad == null) { loadInterstitial(); return; }
        interstitial = null;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
          @Override public void onAdDismissedFullScreenContent() { loadInterstitial(); }
          @Override public void onAdFailedToShowFullScreenContent(@NonNull AdError e) { loadInterstitial(); }
        });
        ad.show(MainActivity.this);
      });
    }

    /** Opt-in rewarded ad. If no ad is available the player still gets the hint. */
    @JavascriptInterface public void showRewarded() {
      runOnUiThread(() -> {
        RewardedAd ad = rewarded;
        if (ad == null) { js("window.__wfReward && window.__wfReward()"); loadRewarded(); return; }
        rewarded = null;
        final boolean[] earned = { false };
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
          @Override public void onAdDismissedFullScreenContent() { if (earned[0]) js("window.__wfReward && window.__wfReward()"); loadRewarded(); }
          @Override public void onAdFailedToShowFullScreenContent(@NonNull AdError e) { js("window.__wfReward && window.__wfReward()"); loadRewarded(); }
        });
        ad.show(MainActivity.this, reward -> earned[0] = true);
      });
    }
  }

  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); game.saveState(out); }
  @Override public void onBackPressed() { if (game.canGoBack()) game.goBack(); else super.onBackPressed(); }
  @Override protected void onDestroy() { if (game != null) game.destroy(); super.onDestroy(); }
}
