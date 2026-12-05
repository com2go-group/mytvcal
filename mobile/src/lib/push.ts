import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from '../api/client';

let lastSent = '';

/**
 * Sends this phone's Expo push token to the server so it can tell us when an air time changes.
 * Does nothing unless notifications are already allowed (we never ask for permission here).
 */
export async function registerPushToken(): Promise<void> {
  if (Platform.OS === 'web' || !Device.isDevice) return;
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    if (data === lastSent) return;
    await api('/v1/me', { method: 'PATCH', body: JSON.stringify({ pushToken: data }) });
    lastSent = data;
  } catch {
    /* retried the next time the app opens */
  }
}

/** Removes the token from the server (used when the user deletes their data). */
export async function clearPushToken(): Promise<void> {
  lastSent = '';
  await api('/v1/me', { method: 'PATCH', body: JSON.stringify({ pushToken: null }) }).catch(() => undefined);
}
