import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Outfit_300Light, Outfit_700Bold } from '@expo-google-fonts/outfit';
import { SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { syncTimeZone } from '../src/api/client';
import { persister } from '../src/lib/cache';
import { initMonitoring, withMonitoring } from '../src/lib/monitoring';
import { useAppExtras } from '../src/lib/useAppExtras';
import { useReminders } from '../src/lib/useReminders';
import { colors } from '../src/theme';

initMonitoring();

function Reminders() {
  useReminders();
  useAppExtras();
  return null;
}

/** What is saved on the phone: public data only. The calendar-feed address (a secret) is never written to disk. */
const SAVED = new Set(['shows', 'genres', 'countries', 'show', 'follows', 'upcoming', 'watch']);

function RootLayout() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1, gcTime: 7 * 86_400_000 } } }));
  const [loaded] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold,
    SpaceGrotesk_500Medium, SpaceGrotesk_700Bold,
    Outfit_300Light, Outfit_700Bold,
  });
  useEffect(() => {
    void syncTimeZone();
  }, []);
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider
        client={client}
        persistOptions={{
          persister,
          maxAge: 7 * 86_400_000,
          buster: 'v1',
          dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && SAVED.has(String(q.queryKey[0])) },
        }}
      >
        <StatusBar style="light" />
        <Reminders />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="show/[id]" options={{ presentation: 'card' }} />
        </Stack>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}

export default withMonitoring(RootLayout);
