import { router } from 'expo-router';
import { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUpcoming } from '../../src/api/hooks';
import { AdBanner } from '../../src/components/AdBanner';
import { EpisodeRow } from '../../src/components/EpisodeRow';
import { OfflineNotice } from '../../src/components/OfflineNotice';
import { Button, Header, Loading, LogoMark, Message } from '../../src/components/ui';
import { todayItems } from '../../src/lib/today';
import { colors, fonts } from '../../src/theme';

export default function Today() {
  const { data, isLoading, isError, refetch, isRefetching } = useUpcoming(2);
  const groups = useMemo(() => todayItems(data?.items ?? []), [data]);
  const total = groups.later.length + groups.earlier.length;
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <Header title="Today" right={<LogoMark size={30} />} />
      <OfflineNotice show={isError && !!data} />
      {isLoading ? (
        <Loading />
      ) : isError && !data ? (
        <Message title="Can't reach myTVcal" body="Check your connection and pull to try again." action={<Button label="Try again" onPress={() => void refetch()} />} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primaryLight} />}
        >
          <Text style={s.date}>{date}</Text>
          {total === 0 ? (
            <Message
              title="Nothing airs today"
              body="None of the shows you follow have an episode today. Check Upcoming to see what's next."
              action={<Button label="See upcoming" kind="secondary" onPress={() => router.push('/')} />}
            />
          ) : null}
          {groups.later.length ? <Text style={s.section}>Still to come</Text> : null}
          {groups.later.map((e) => <EpisodeRow key={e.id} ep={e} />)}
          {groups.earlier.length ? <Text style={s.section}>Already aired today</Text> : null}
          {groups.earlier.map((e) => <EpisodeRow key={e.id} ep={e} />)}
        </ScrollView>
      )}
      <AdBanner />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  date: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.muted, marginBottom: 4 },
  section: { fontFamily: fonts.heading, fontSize: 15, color: colors.primaryLight, marginTop: 18, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 },
});
