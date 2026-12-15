/**
 * Third-party services, all OFF until configured AND (for analytics/ads) consented.
 *  - VITE_PLAUSIBLE_DOMAIN : cookieless analytics (Plausible). Loaded only after consent.
 *  - VITE_ADSENSE_CLIENT   : AdSense H5 Games Ads (ca-pub-...). Only after Google approves the site.
 *  - VITE_FEEDBACK_EMAIL   : where the feedback form's mailto goes.
 * No personal data is collected by the app itself; progress lives in the player's browser.
 */
const env = import.meta.env;
export const CONFIG = {
  plausible: (env.VITE_PLAUSIBLE_DOMAIN as string) || '',
  adsense: (env.VITE_ADSENSE_CLIENT as string) || '',
  feedbackEmail: (env.VITE_FEEDBACK_EMAIL as string) || 'hello@wonderfolio.studio',
  premiumUrl: (env.VITE_PREMIUM_URL as string) || '',
  bookUrl: (env.VITE_BOOK_URL as string) || 'https://wonderfoliostudio.gumroad.com/l/brain-breaks',
  samplerUrl: (env.VITE_SAMPLER_URL as string) || 'https://wonderfoliostudio.gumroad.com/l/free-brain-breaks',
};

let analyticsOn = false;
export function enableAnalytics() {
  if (analyticsOn || !CONFIG.plausible) return;
  analyticsOn = true;
  const s = document.createElement('script');
  s.defer = true;
  s.dataset.domain = CONFIG.plausible;
  s.src = 'https://plausible.io/js/script.tagged-events.js';
  document.head.appendChild(s);
}

type PlausibleFn = (e: string, o?: { props?: Record<string, string | number> }) => void;
export function track(event: string, props?: Record<string, string | number>) {
  if (!analyticsOn) return;
  const p = (window as unknown as { plausible?: PlausibleFn }).plausible;
  p?.(event, props ? { props } : undefined);
}

/* ---------- ads (H5 Games Ad Placement API) ---------- */
type AdBreak = (o: Record<string, unknown>) => void;
let adsLoaded = false;
export function enableAds() {
  if (adsLoaded || !CONFIG.adsense) return;
  adsLoaded = true;
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CONFIG.adsense}`;
  s.dataset.adFrequencyHint = '120s';
  document.head.appendChild(s);
  const w = window as unknown as { adsbygoogle: unknown[]; adBreak: AdBreak; adConfig: AdBreak };
  w.adsbygoogle = w.adsbygoogle || [];
  w.adBreak = w.adConfig = function (o: unknown) { (w.adsbygoogle as unknown[]).push(o); } as AdBreak;
  w.adConfig({ preloadAdBreaks: 'on', sound: 'off' });
}
export const adsReady = () => adsLoaded;

/* ---------- Android app: native AdMob bridge (window.WonderfolioAds, set by the app) ---------- */
type NativeAds = { available: () => boolean; showInterstitial: () => void; showRewarded: () => void };
const nativeAds = (): NativeAds | undefined => (window as unknown as { WonderfolioAds?: NativeAds }).WonderfolioAds;
export const inAndroidApp = () => !!nativeAds();

/** Interstitial only at a natural break (after finishing the daily set) — never mid-puzzle. */
export function naturalBreak(name: string) {
  const n = nativeAds();
  if (n) { try { if (n.available()) n.showInterstitial(); } catch { /* no ad */ } return; }
  if (!adsLoaded) return;
  (window as unknown as { adBreak: AdBreak }).adBreak({ type: 'next', name });
}

/** Optional rewarded ad for an extra hint. Hints are always free when ads are off. */
export function rewardedHint(onReward: () => void) {
  const n = nativeAds();
  if (n) {
    try {
      if (!n.available()) { onReward(); return; }
      (window as unknown as { __wfReward?: () => void }).__wfReward = () => { onReward(); (window as unknown as { __wfReward?: () => void }).__wfReward = undefined; };
      n.showRewarded();
    } catch { onReward(); }
    return;
  }
  if (!adsLoaded) { onReward(); return; }
  (window as unknown as { adBreak: AdBreak }).adBreak({
    type: 'reward', name: 'hint',
    beforeReward: (show: () => void) => show(),
    adViewed: onReward,
    adDismissed: () => {},
    // no ad available (not ready / capped / error): don't punish the player — give the hint
    adBreakDone: (info: { breakStatus: string }) => { if (!['viewed', 'dismissed'].includes(info.breakStatus)) onReward(); },
  });
}
