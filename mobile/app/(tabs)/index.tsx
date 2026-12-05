import { router } from 'expo-router';
import { useMemo } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUpcoming } from '../../src/api/hooks';
import type { UpcomingItem } from '../../src/api/types';
import { Button, Header, Loading, LogoMark, Message } from '../../src/components/ui';
import { EpisodeRow } from '../../src/components/EpisodeRow';
import { OfflineNotice } from '../../src/components/OfflineNotice';
import { AdBanner } from '../../src/components/AdBanner';
import { dayLabel, episodeDate } from '../../src/lib/when';
import { colors, fonts } from '../../src/theme';

export default function Upcoming() {
  const { data, isLoading, isError, refetch, isRefetching } = useUpcoming(30);
  const offline = isError && !!data;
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
      <OfflineNotice show={offline} />
      {isLoading ? (
        <Loading />
      ) : isError && !data ? (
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
          renderItem={({ item }) => <EpisodeRow ep={item} />}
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
});
