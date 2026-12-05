import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useFollows } from '../api/hooks';
import { registerPushToken } from './push';
import { maybeAskForRating, recordOpen } from './rate';
import { useWidget } from './useWidget';

/** Things to do whenever the app comes to the front: tell the server our push token, and (rarely) ask for a rating. */
export function useAppExtras(): void {
  const { data } = useFollows();
  const followCount = data?.items.length ?? 0;
  useWidget();

  useEffect(() => {
    void registerPushToken();
    void recordOpen();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void registerPushToken();
        void recordOpen();
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!followCount) return;
    // Wait a few seconds so the sheet never appears the moment the app opens.
    const t = setTimeout(() => void maybeAskForRating(followCount), 6000);
    return () => clearTimeout(t);
  }, [followCount]);
}
