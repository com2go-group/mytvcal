import { router } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFollows } from '../../src/api/hooks';
import { ShowCard } from '../../src/components/ShowCard';
import { Button, Header, Loading, Message } from '../../src/components/ui';
import { OfflineNotice } from '../../src/components/OfflineNotice';
import { AdBanner } from '../../src/components/AdBanner';
import { countdown } from '../../src/lib/when';
import { colors } from '../../src/theme';

export default function MyShows() {
  const { data, isLoading, isError, refetch, isRefetching } = useFollows();
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <Header title="My shows" />
      <OfflineNotice show={isError && !!data} />
      {isLoading ? (
        <Loading />
      ) : isError && !data ? (
        <Message title="Can't reach myTVcal" action={<Button label="Try again" onPress={() => void refetch()} />} />
      ) : !data?.items.length ? (
        <Message title="No shows yet" body="Pick the shows you love and we'll tell you when new episodes air." action={<Button label="Discover shows" onPress={() => router.push('/discover')} />} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(x) => String(x.id)}
          renderItem={({ item }) => <ShowCard show={item} badge={item.next ? `Next ${item.next.code} · ${countdown(item.next)}` : 'No upcoming episodes'} />}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primaryLight} />}
        />
      )}
      <AdBanner />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.bg } });
