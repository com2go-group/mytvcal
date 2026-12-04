import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/** Ads need native code, so they are off on the web and inside Expo Go. */
export const adsSupported = Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type AdsModule = typeof import('react-native-google-mobile-ads');
let mod: AdsModule | null = null;
let ready: Promise<boolean> | null = null;

export function adsModule(): AdsModule | null {
  if (!adsSupported) return null;
  try {
    mod ??= require('react-native-google-mobile-ads') as AdsModule;
    return mod;
  } catch {
    return null;
  }
}

/** Real banner unit ids come from the build environment; Google's test unit is used until they are set. */
export function bannerUnitId(): string {
  const m = adsModule();
  if (!m) return '';
  const real = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS : process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID;
  return __DEV__ || !real ? m.TestIds.ADAPTIVE_BANNER : real;
}

/**
 * Order matters: (1) iOS tracking permission, (2) Google's consent form where required (EU/UK),
 * (3) only then start the ads SDK. Resolves true when ads may be requested.
 */
export function initAds(): Promise<boolean> {
  ready ??= (async () => {
    const m = adsModule();
    if (!m) return false;
    try {
      if (Platform.OS === 'ios') {
        const att = await import('expo-tracking-transparency');
        await att.requestTrackingPermissionsAsync();
      }
      const info = await m.AdsConsent.gatherConsent();
      if (!info.canRequestAds) return false;
      await m.default().initialize();
      return true;
    } catch {
      return false;
    }
  })();
  return ready;
}
