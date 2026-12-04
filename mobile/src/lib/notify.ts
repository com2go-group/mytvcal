import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { PlannedNotification } from './plan';

export function setupNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync('episodes', {
      name: 'Episode reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#6C5CE7',
    });
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}


let lastSignature = '';

/** Replaces all pending reminders with the freshly planned ones (skipped when nothing changed). */
export async function applySchedule(planned: PlannedNotification[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const signature = planned.map((p) => `${p.id}@${p.at.getTime()}:${p.body}`).join('|');
  if (signature === lastSignature) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const p of planned) {
    await Notifications.scheduleNotificationAsync({
      identifier: p.id,
      content: { title: p.title, body: p.body, data: { showId: p.showId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: 'episodes' },
    });
  }
  lastSignature = signature;
}

/** Schedules a reminder one minute from now so the user can check that alerts reach their phone. */
export async function scheduleTestReminder(showTitle: string, showId: number): Promise<boolean> {
  if (!(await ensureNotificationPermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: `${showTitle} · test reminder`, body: 'This is how your episode reminders will look.', data: { showId } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Date.now() + 60_000), channelId: 'episodes' },
  });
  return true;
}
