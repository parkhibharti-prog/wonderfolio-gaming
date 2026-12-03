package com.wonderfoliostudio.puzzles;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.*;
import android.widget.*;
import android.view.*;
import androidx.webkit.WebViewAssetLoader;
import com.google.android.gms.ads.*;
import com.google.android.ump.*;

public class MainActivity extends Activity {
 private WebView game;
 private LinearLayout layout;
 private AdView ad;
 private boolean adsStarted;
 private ConsentInformation consent;
 @Override public void onCreate(Bundle state) {
  super.onCreate(state);
  layout=new LinearLayout(this); layout.setOrientation(LinearLayout.VERTICAL);
  layout.setBackgroundColor(0xfffaf9f5);
  layout.setOnApplyWindowInsetsListener((v,insets)->{v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets;});
  game=new WebView(this);
  game.getSettings().setJavaScriptEnabled(true);
  game.getSettings().setDomStorageEnabled(true);
  game.getSettings().setAllowFileAccess(false);
  game.getSettings().setAllowContentAccess(false);
  game.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
  game.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){return loader.shouldInterceptRequest(req.getUrl());}
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){Uri u=req.getUrl();if("https".equals(u.getScheme())&&"appassets.androidplatform.net".equals(u.getHost()))return false;if("https".equals(u.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}}return true;}
  });
  layout.addView(game,new LinearLayout.LayoutParams(-1,0,1));
  Button privacy=new Button(this);privacy.setText("Ad privacy choices");privacy.setVisibility(View.GONE);
  layout.addView(privacy,new LinearLayout.LayoutParams(-1,-2));
  setContentView(layout);
  game.loadUrl("https://appassets.androidplatform.net/assets/index.html");
  if(!BuildConfig.DEBUG)return; // Release builds intentionally do not request ads.
  consent=UserMessagingPlatform.getConsentInformation(this);
  privacy.setOnClickListener(v->UserMessagingPlatform.showPrivacyOptionsForm(this,error->{}));
  consent.requestConsentInfoUpdate(this,new ConsentRequestParameters.Builder().build(),()->{
   UserMessagingPlatform.loadAndShowConsentFormIfRequired(this,error->{
    if(consent.getPrivacyOptionsRequirementStatus()==ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED)privacy.setVisibility(View.VISIBLE);
    if(consent.canRequestAds())startTestAds();
   });
  },error->{if(consent.canRequestAds())startTestAds();});
 }
 private void startTestAds(){
  if(adsStarted||!BuildConfig.DEBUG)return;adsStarted=true;
  new Thread(()->MobileAds.initialize(this,status->runOnUiThread(()->{
   if(isFinishing()||isDestroyed())return;
   ad=new AdView(this);ad.setAdUnitId("ca-app-pub-3940256099942544/6300978111");ad.setAdSize(AdSize.BANNER);
   LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(-2,-2);params.gravity=Gravity.CENTER_HORIZONTAL;
   layout.addView(ad,params);ad.loadAd(new AdRequest.Builder().build());
  }))).start();
 }
 @Override protected void onPause(){if(ad!=null)ad.pause();super.onPause();}
 @Override protected void onResume(){super.onResume();if(ad!=null)ad.resume();}
 @Override protected void onDestroy(){if(ad!=null)ad.destroy();if(game!=null)game.destroy();super.onDestroy();}
 @Override public void onBackPressed(){if(game!=null&&game.canGoBack())game.goBack();else super.onBackPressed();}
}