import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Show } from '../api/types';
import { colors, fonts, radius } from '../theme';
import { Poster } from './ui';

export function ShowCard({ show, badge }: { show: Show; badge?: string }) {
  const meta = [show.network, show.country?.code, show.genres.slice(0, 2).join(' · ')].filter(Boolean).join('  ·  ');
  return (
    <Link href={{ pathname: '/show/[id]', params: { id: show.id } }} asChild>
      <Pressable accessibilityRole="button" accessibilityLabel={show.title} style={s.card}>
        <Poster uri={show.imageUrl} width={64} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.title} numberOfLines={2}>{show.title}</Text>
          {meta ? <Text style={s.meta} numberOfLines={1}>{meta}</Text> : null}
          <View style={s.row}>
            {show.rating ? <Text style={s.rating}>★ {show.rating.toFixed(1)}</Text> : null}
            {badge ? <Text style={s.badge}>{badge}</Text> : null}
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', gap: 14, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: 10 },
  title: { fontFamily: fonts.heading, fontSize: 17, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 2 },
  rating: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.amber },
  badge: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.primaryLight },
});
