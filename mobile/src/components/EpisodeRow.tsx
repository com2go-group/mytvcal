import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { UpcomingItem } from '../api/types';
import { countdown, timeLabel } from '../lib/when';
import { colors, fonts, radius } from '../theme';
import { Poster } from './ui';

export function EpisodeRow({ ep }: { ep: UpcomingItem }) {
  return (
    <Link href={{ pathname: '/show/[id]', params: { id: ep.show.id } }} asChild>
      <Pressable accessibilityRole="button" accessibilityLabel={`${ep.show.title} ${ep.code}`} style={s.row}>
        <Poster uri={ep.show.imageUrl} width={52} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.show} numberOfLines={1}>{ep.show.title}</Text>
          <Text style={s.ep} numberOfLines={1}>{ep.code} · {ep.title}</Text>
          <View style={s.line}>
            <Text style={s.time}>{timeLabel(ep)}</Text>
            {ep.show.network ? <Text style={s.net} numberOfLines={1}>{ep.show.network}</Text> : null}
            {ep.moved ? <Text style={s.moved}>Time changed</Text> : null}
          </View>
        </View>
        <Text style={[s.count, ep.aired && { color: colors.muted }]}>{countdown(ep)}</Text>
      </Pressable>
    </Link>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: 8 },
  show: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  ep: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  line: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  time: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
  net: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, flexShrink: 1 },
  moved: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.bg, backgroundColor: colors.amber, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  count: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.amber },
});
