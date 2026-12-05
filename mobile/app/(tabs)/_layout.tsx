import { Tabs } from 'expo-router';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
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

const SunIcon = ({ color }: IconProps) => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Circle cx={12} cy={12} r={4} stroke={color as string} {...stroke} />
    <Path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" stroke={color as string} {...stroke} />
  </Svg>
);
const GearIcon = ({ color }: IconProps) => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path d="M4 7h10M18 7h2M4 17h2M10 17h10" stroke={color as string} {...stroke} />
    <Circle cx={16} cy={7} r={2.2} stroke={color as string} {...stroke} />
    <Circle cx={8} cy={17} r={2.2} stroke={color as string} {...stroke} />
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
      <Tabs.Screen name="today" options={{ title: 'Today', tabBarIcon: SunIcon }} />
      <Tabs.Screen name="index" options={{ title: 'Upcoming', tabBarIcon: CalendarIcon }} />
      <Tabs.Screen name="shows" options={{ title: 'My shows', tabBarIcon: StarIcon }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: SearchIcon }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: GearIcon }} />
    </Tabs>
  );
}
