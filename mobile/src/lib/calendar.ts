import * as Calendar from 'expo-calendar/legacy';
import { Alert, Linking, Platform } from 'react-native';
import type { Episode } from '../api/types';
import { episodeDate } from './when';

/** Adds one episode to the phone's default calendar, with a reminder before it starts. */
export async function addEpisodeToCalendar(showTitle: string, ep: Episode, leadMinutes: number): Promise<void> {
  if (Platform.OS === 'web') {
    Alert.alert('Calendar', 'Adding to the calendar works in the phone app.');
    return;
  }
  const perm = await Calendar.requestCalendarPermissionsAsync();
  if (perm.status !== 'granted') {
    Alert.alert('Calendar access needed', 'Allow calendar access in Settings to add episodes.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open Settings', onPress: () => void Linking.openSettings() },
    ]);
    return;
  }
  let calendarId: string;
  try {
    calendarId = (await Calendar.getDefaultCalendarAsync()).id;
  } catch {
    const writable = (await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT)).find((c) => c.allowsModifications);
    if (!writable) {
      Alert.alert('No calendar found', 'Create a calendar on your phone first.');
      return;
    }
    calendarId = writable.id;
  }
  const start = episodeDate(ep);
  const timed = ep.timeKnown && !!ep.airsAt;
  const end = new Date(start.getTime() + (ep.runtime ?? 60) * 60_000);
  await Calendar.createEventAsync(calendarId, {
    title: `${showTitle} ${ep.code}`,
    notes: ep.title,
    startDate: start,
    endDate: timed ? end : new Date(start.getTime() + 86_400_000),
    allDay: !timed,
    alarms: timed ? [{ relativeOffset: -leadMinutes }] : [],
  });
  Alert.alert('Added to your calendar', `${showTitle} ${ep.code}`);
}
