import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { adsModule, adsSupported, bannerUnitId, initAds } from '../lib/ads';

/** Banner shown at the bottom of list screens. Renders nothing until ads are allowed and ready. */
export function AdBanner() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (adsSupported) void initAds().then(setOk);
  }, []);
  const m = adsModule();
  if (!ok || !m) return null;
  const { BannerAd, BannerAdSize } = m;
  return (
    <View accessibilityLabel="Advertisement" style={{ alignItems: 'center', paddingVertical: 6 }}>
      <BannerAd unitId={bannerUnitId()} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
    </View>
  );
}
