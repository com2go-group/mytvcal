import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, fonts, radius } from '../theme';

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 96 96" width={size} height={size} accessibilityLabel="myTVcal">
      <Rect x={8} y={16} width={80} height={72} rx={20} fill={colors.primary} />
      <Path d="M8 36h80" stroke="#fff" strokeOpacity={0.28} strokeWidth={3} />
      <Rect x={26} y={6} width={9} height={22} rx={4.5} fill="#fff" />
      <Rect x={61} y={6} width={9} height={22} rx={4.5} fill="#fff" />
      <Path d="M40 48v26l22-13z" fill="#fff" stroke="#fff" strokeWidth={6} strokeLinejoin="round" />
      <Circle cx={84} cy={20} r={11} fill={colors.amber} stroke={colors.bg} strokeWidth={4} />
    </Svg>
  );
}

export function Wordmark({ size = 24 }: { size?: number }) {
  return (
    <Text style={{ fontFamily: fonts.logoLight, fontSize: size, color: colors.text, letterSpacing: -0.5 }}>
      my<Text style={{ fontFamily: fonts.logoBold, color: colors.primaryLight }}>TV</Text>cal
    </Text>
  );
}

export function Header({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={s.header}>
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={s.h1}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[s.chip, active && s.chipActive]}
    >
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  busy,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  busy?: boolean;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      style={[s.btn, kind === 'primary' && s.btnPrimary, kind === 'secondary' && s.btnSecondary, kind === 'ghost' && s.btnGhost, style]}
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={[s.btnText, kind === 'ghost' && { color: colors.primaryLight }]}>{label}</Text>}
    </Pressable>
  );
}

export function Poster({ uri, width, height }: { uri: string | null; width: number; height?: number }) {
  const h = height ?? Math.round(width * 1.45);
  return uri ? (
    <Image source={{ uri }} style={{ width, height: h, borderRadius: radius.sm, backgroundColor: colors.surface2 }} contentFit="cover" transition={150} />
  ) : (
    <View style={{ width, height: h, borderRadius: radius.sm, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <LogoMark size={Math.min(width, 48) * 0.7} />
    </View>
  );
}

export function Loading() {
  return (
    <View style={s.center}>
      <ActivityIndicator color={colors.primaryLight} />
    </View>
  );
}

export function Message({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={s.center}>
      <Text style={s.msgTitle}>{title}</Text>
      {body ? <Text style={s.msgBody}>{body}</Text> : null}
      {action}
    </View>
  );
}

export const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  h1: { fontFamily: fonts.heading, fontSize: 28, color: colors.text, letterSpacing: -0.5 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface2, marginRight: 8, minHeight: 36, justifyContent: 'center' },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.muted },
  chipTextActive: { color: '#fff' },
  btn: { minHeight: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnPrimary: { backgroundColor: colors.primary },
  btnSecondary: { backgroundColor: colors.surface2 },
  btnGhost: { backgroundColor: 'transparent' },
  btnText: { fontFamily: fonts.bodySemi, fontSize: 16, color: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  msgTitle: { fontFamily: fonts.heading, fontSize: 20, color: colors.text, textAlign: 'center' },
  msgBody: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22 },
});
