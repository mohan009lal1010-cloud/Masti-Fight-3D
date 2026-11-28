/**
 * AdMob Integration Module (Android Capacitor / Native Bridge Ready)
 *
 * Replace the placeholder IDs below with your real Google AdMob IDs
 * before publishing to Google Play Store.
 * Never renders fake ads or crashes when AdMob is unconfigured or running on web.
 */

export const ADMOB_PLACEHOLDERS = {
  ANDROID_APP_ID: 'ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY',
  BANNER_AD_UNIT_ID: 'ca-app-pub-XXXXXXXXXXXXXXXX/1111111111',
  INTERSTITIAL_AD_UNIT_ID: 'ca-app-pub-XXXXXXXXXXXXXXXX/2222222222',
  REWARDED_AD_UNIT_ID: 'ca-app-pub-XXXXXXXXXXXXXXXX/3333333333',
} as const;

interface CapacitorAdMobPlugin {
  initialize?: (options: Record<string, unknown>) => Promise<void>;
  showBanner?: (options: Record<string, unknown>) => Promise<void>;
  hideBanner?: () => Promise<void>;
  prepareInterstitial?: (options: Record<string, unknown>) => Promise<void>;
  showInterstitial?: () => Promise<void>;
}

function getNativeAdMobPlugin(): CapacitorAdMobPlugin | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    Capacitor?: { Plugins?: { AdMob?: CapacitorAdMobPlugin } };
  };
  return win.Capacitor?.Plugins?.AdMob ?? null;
}

class AdMobService {
  private initialized = false;

  public isConfigured(): boolean {
    return (
      !ADMOB_PLACEHOLDERS.ANDROID_APP_ID.includes('XXXX') &&
      !ADMOB_PLACEHOLDERS.BANNER_AD_UNIT_ID.includes('XXXX')
    );
  }

  public isNativeBridgeAvailable(): boolean {
    return getNativeAdMobPlugin() !== null;
  }

  public async initialize(): Promise<boolean> {
    if (!this.isConfigured()) {
      return false;
    }
    const plugin = getNativeAdMobPlugin();
    if (!plugin?.initialize) {
      return false;
    }
    try {
      await plugin.initialize({ requestTrackingAuthorization: false });
      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  public async showPostMatchInterstitial(): Promise<void> {
    if (!this.initialized || !this.isConfigured()) return;
    const plugin = getNativeAdMobPlugin();
    if (!plugin?.prepareInterstitial || !plugin?.showInterstitial) return;
    try {
      await plugin.prepareInterstitial({
        adId: ADMOB_PLACEHOLDERS.INTERSTITIAL_AD_UNIT_ID,
      });
      await plugin.showInterstitial();
    } catch {
      // Safe no-op if ad fails to load
    }
  }
}

export const admobService = new AdMobService();
