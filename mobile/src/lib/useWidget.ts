import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useUpcoming } from '../api/hooks';
import { buildWidgetTimeline } from './widgetTimeline';

/** Pushes the next episodes to the iOS home-screen widget. Does nothing where widgets are not built in. */
export function useWidget(): void {
  const { data } = useUpcoming(60);
  useEffect(() => {
    if (Platform.OS !== 'ios' || !data) return;
    try {
      // Loaded lazily: the native module only exists in builds made with widgets enabled.
      const widget = (require('../widgets/NextEpisodes') as typeof import('../widgets/NextEpisodes')).default;
      widget.updateTimeline(buildWidgetTimeline(data.items));
    } catch {
      /* no widget in this build */
    }
  }, [data]);
}
