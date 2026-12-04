import { Tabs } from 'expo-router';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors, fonts } from '../../src/theme';

type IconProps = { color: unknown };
const stroke = { strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

const CalendarIcon = ({ color }: IconProps) => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Rect x={3.5} y={5} width={17} height={15.5} rx={4} stroke={color as string} {...stroke} />
    <Path d="M3.5 10h17M8 3v4M16 3v4" stroke={color as string} {...stroke} />
  </Svg>
);
const StarIcon = ({ color }: IconProps) => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z" stroke={color as string} {...stroke} />
  </Svg>
);
const SearchIcon = ({ color }: IconProps) => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" stroke={color as string} {...stroke} />
  </Svg>
);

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
      <Tabs.Screen name="index" options={{ title: 'Upcoming', tabBarIcon: CalendarIcon }} />
      <Tabs.Screen name="shows" options={{ title: 'My shows', tabBarIcon: StarIcon }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: SearchIcon }} />
    </Tabs>
  );
}
