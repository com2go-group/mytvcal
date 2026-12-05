import * as Sentry from '@sentry/react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const monitoringEnabled = !!dsn && !__DEV__;

/** Crash reports only, no tracking: nothing about the user is attached. Does nothing until a DSN is configured. */
export function initMonitoring(): void {
  if (!monitoringEnabled) return;
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    enableAutoSessionTracking: false,
    tracesSampleRate: 0,
    beforeSend: (event) => {
      delete event.user;
      delete event.request;
      return event;
    },
  });
}

export function withMonitoring<T extends React.ComponentType<never>>(component: T): T {
  return monitoringEnabled ? (Sentry.wrap(component as React.ComponentType<Record<string, unknown>>) as unknown as T) : component;
}
