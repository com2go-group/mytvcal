import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors, fonts } from '../../src/theme';

const icon = (glyph: string) => ({ color }: { color: unknown }) => <Text style={{ fontSize: 20, color: color as string }}>{glyph}</Text>;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryLight,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.surface2 },
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 12 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Upcoming', tabBarIcon: icon('▦') }} />
      <Tabs.Screen name="shows" options={{ title: 'My shows', tabBarIcon: icon('★') }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: icon('⌕') }} />
    </Tabs>
  );
}
