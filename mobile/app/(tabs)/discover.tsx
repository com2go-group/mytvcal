import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCountries, useGenres, useShows } from '../../src/api/hooks';
import type { ShowFilters } from '../../src/api/types';
import { ShowCard } from '../../src/components/ShowCard';
import { Button, Chip, Header, Loading, Message } from '../../src/components/ui';
import { colors, fonts, radius } from '../../src/theme';

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function Discover() {
  const [filters, setFilters] = useState<ShowFilters>({ q: '', genres: [], countries: [], sort: 'popular' });
  const [text, setText] = useState('');
  const [timer, setTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const genres = useGenres();
  const countries = useCountries();
  const shows = useShows(filters);
  const items = useMemo(() => shows.data?.pages.flatMap((p) => p.items) ?? [], [shows.data]);
  const total = shows.data?.pages[0]?.total ?? 0;
  const activeCount = filters.genres.length + filters.countries.length;

  const onSearch = (v: string) => {
    setText(v);
    if (timer) clearTimeout(timer);
    setTimer(setTimeout(() => setFilters((f) => ({ ...f, q: v })), 350));
  };

  const header = (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      <TextInput
        value={text}
        onChangeText={onSearch}
        placeholder="Search shows"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Search shows"
        returnKeyType="search"
        autoCorrect={false}
        style={s.search}
      />
      <View style={{ flexDirection: 'row' }}>
        <Chip label="Popular" active={filters.sort === 'popular'} onPress={() => setFilters((f) => ({ ...f, sort: 'popular' }))} />
        <Chip label="Recent" active={filters.sort === 'recent'} onPress={() => setFilters((f) => ({ ...f, sort: 'recent' }))} />
        {activeCount ? <Chip label={`Clear filters (${activeCount})`} onPress={() => setFilters((f) => ({ ...f, genres: [], countries: [] }))} /> : null}
      </View>
      <Text style={s.label}>Genre</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {(genres.data?.items ?? []).slice(0, 24).map((g) => (
          <Chip key={g.name} label={g.name} active={filters.genres.includes(g.name.toLowerCase())} onPress={() => setFilters((f) => ({ ...f, genres: toggle(f.genres, g.name.toLowerCase()) }))} />
        ))}
      </ScrollView>
      <Text style={s.label}>Country</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {(countries.data?.items ?? []).slice(0, 16).map((c) => (
          <Chip key={c.code} label={c.name ?? c.code} active={filters.countries.includes(c.code.toLowerCase())} onPress={() => setFilters((f) => ({ ...f, countries: toggle(f.countries, c.code.toLowerCase()) }))} />
        ))}
      </ScrollView>
      {!shows.isLoading && !shows.isError ? <Text style={s.count}>{total.toLocaleString()} shows</Text> : null}
    </View>
  );

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <Header title="Discover" />
      {shows.isLoading ? (
        <Loading />
      ) : shows.isError ? (
        <Message title="Can't reach myTVcal" action={<Button label="Try again" onPress={() => void shows.refetch()} />} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(x) => String(x.id)}
          ListHeaderComponent={header}
          ListEmptyComponent={<Message title="No shows match" body="Try removing a filter or searching for something else." />}
          renderItem={({ item }) => <ShowCard show={item} />}
          onEndReached={() => shows.hasNextPage && !shows.isFetchingNextPage && void shows.fetchNextPage()}
          onEndReachedThreshold={0.6}
          ListFooterComponent={<>{shows.isFetchingNextPage ? <ActivityIndicator color={colors.primaryLight} style={{ margin: 16 }} /> : null}</>}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  search: { backgroundColor: colors.surface, color: colors.text, fontFamily: fonts.body, fontSize: 16, paddingHorizontal: 16, minHeight: 48, borderRadius: radius.md },
  label: { fontFamily: fonts.heading, fontSize: 13, color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 },
  count: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
});
