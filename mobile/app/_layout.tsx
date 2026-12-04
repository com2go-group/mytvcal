import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Outfit_300Light, Outfit_700Bold } from '@expo-google-fonts/outfit';
import { SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { syncTimeZone } from '../src/api/client';
import { useReminders } from '../src/lib/useReminders';
import { colors } from '../src/theme';

function Reminders() {
  useReminders();
  return null;
}

export default function RootLayout() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1 } } }));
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
      <QueryClientProvider client={client}>
        <StatusBar style="light" />
        <Reminders />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="show/[id]" options={{ presentation: 'card' }} />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
