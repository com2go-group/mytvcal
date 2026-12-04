import { Link, router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUpcoming } from '../../src/api/hooks';
import type { UpcomingItem } from '../../src/api/types';
import { Button, Header, Loading, LogoMark, Message, Poster } from '../../src/components/ui';
import { AdBanner } from '../../src/components/AdBanner';
import { countdown, dayLabel, episodeDate, timeLabel } from '../../src/lib/when';
import { colors, fonts, radius } from '../../src/theme';

function Row({ ep }: { ep: UpcomingItem }) {
  return (
    <Link href={{ pathname: '/show/[id]', params: { id: ep.show.id } }} asChild>
      <Pressable accessibilityRole="button" accessibilityLabel={`${ep.show.title} ${ep.code}`} style={s.row}>
        <Poster uri={ep.show.imageUrl} width={52} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.show} numberOfLines={1}>{ep.show.title}</Text>
          <Text style={s.ep} numberOfLines={1}>{ep.code} · {ep.title}</Text>
          <View style={s.line}>
            <Text style={s.time}>{timeLabel(ep)}</Text>
            {ep.moved ? <Text style={s.moved}>Time changed</Text> : null}
          </View>
        </View>
        <Text style={[s.count, ep.aired && { color: colors.muted }]}>{countdown(ep)}</Text>
      </Pressable>
    </Link>
  );
}

export default function Upcoming() {
  const { data, isLoading, isError, refetch, isRefetching } = useUpcoming(30);
  const sections = useMemo(() => {
    const groups = new Map<string, { title: string; data: UpcomingItem[] }>();
    for (const ep of data?.items ?? []) {
      const d = episodeDate(ep);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!groups.has(key)) groups.set(key, { title: dayLabel(d), data: [] });
      groups.get(key)!.data.push(ep);
    }
    return [...groups.values()];
  }, [data]);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <Header title="Upcoming" right={<LogoMark size={30} />} />
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <Message title="Can't reach myTVcal" body="Check your connection and pull to try again." action={<Button label="Try again" onPress={() => void refetch()} />} />
      ) : sections.length === 0 ? (
        <Message
          title="Nothing coming up yet"
          body="Follow a few shows and their next episodes will show up here, in your own time zone."
          action={<Button label="Find shows" onPress={() => router.push('/discover')} />}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(e) => String(e.id)}
          renderItem={({ item }) => <Row ep={item} />}
          renderSectionHeader={({ section }) => <Text style={s.section}>{section.title}</Text>}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          stickySectionHeadersEnabled={false}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primaryLight} />}
        />
      )}
      <AdBanner />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  section: { fontFamily: fonts.heading, fontSize: 15, color: colors.primaryLight, marginTop: 18, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: 8 },
  show: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  ep: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  line: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  time: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
  moved: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.bg, backgroundColor: colors.amber, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  count: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.amber },
});
