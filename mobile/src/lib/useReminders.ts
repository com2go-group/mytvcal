import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { useUpcoming } from '../api/hooks';
import { applySchedule, setupNotifications } from './notify';
import { planNotifications } from './plan';

setupNotifications();

/** Keeps the phone's reminders in step with the server: runs on launch and whenever the schedule changes. */
export function useReminders(): void {
  const { data } = useUpcoming(60);
  useEffect(() => {
    if (data) void applySchedule(planNotifications(data.items)).catch(() => undefined);
  }, [data]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const id = Number((r.notification.request.content.data as { showId?: number } | undefined)?.showId);
      if (id) router.push({ pathname: '/show/[id]', params: { id } });
    });
    return () => sub.remove();
  }, []);
}
