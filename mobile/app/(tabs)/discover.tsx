import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCountries, useGenres, useShows } from '../../src/api/hooks';
import type { ShowFilters } from '../../src/api/types';
import { OfflineNotice } from '../../src/components/OfflineNotice';
import { AdBanner } from '../../src/components/AdBanner';
import { ShowCard } from '../../src/components/ShowCard';
import { Button, Chip, Header, Loading, Message } from '../../src/components/ui';
import { colors, fonts, radius } from '../../src/theme';

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function Discover() {
  const [filters, setFilters] = useState<ShowFilters>({ q: '', genres: [], countries: [], sort: 'popular' });
  const [text, setText] = useState('');
  const [timer, setTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [sheet, setSheet] = useState(false);
  const genres = useGenres();
  const countries = useCountries();
  const shows = useShows(filters);
  const items = useMemo(() => shows.data?.pages.flatMap((p) => p.items) ?? [], [shows.data]);
  const total = shows.data?.pages[0]?.total ?? 0;
  const activeCount = filters.genres.length + filters.countries.length;
  const countryName = (code: string) => countries.data?.items.find((c) => c.code.toLowerCase() === code)?.name ?? code.toUpperCase();
  const clear = () => setFilters((f) => ({ ...f, genres: [], countries: [] }));

  const onSearch = (v: string) => {
    setText(v);
    if (timer) clearTimeout(timer);
    setTimer(setTimeout(() => setFilters((f) => ({ ...f, q: v })), 350));
  };

  const header = (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput
          value={text}
          onChangeText={onSearch}
          placeholder="Search shows"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search shows"
          returnKeyType="search"
          autoCorrect={false}
          style={[s.search, { flex: 1 }]}
        />
        <Pressable onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel="Filters" style={s.filterBtn}>
          <Text style={s.filterText}>Filters</Text>
          {activeCount ? <Text style={s.badge}>{activeCount}</Text> : null}
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <Chip label="Popular" active={filters.sort === 'popular'} onPress={() => setFilters((f) => ({ ...f, sort: 'popular' }))} />
        <Chip label="Recent" active={filters.sort === 'recent'} onPress={() => setFilters((f) => ({ ...f, sort: 'recent' }))} />
      </View>
      {activeCount ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {filters.genres.map((g) => <Chip key={`g${g}`} active label={`${g} ✕`} onPress={() => setFilters((f) => ({ ...f, genres: toggle(f.genres, g) }))} />)}
          {filters.countries.map((c) => <Chip key={`c${c}`} active label={`${countryName(c)} ✕`} onPress={() => setFilters((f) => ({ ...f, countries: toggle(f.countries, c) }))} />)}
        </ScrollView>
      ) : null}
      {!shows.isLoading && !shows.isError ? <Text style={s.count}>{total.toLocaleString()} shows</Text> : null}
    </View>
  );

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <Header title="Discover" />
      <OfflineNotice show={shows.isError && !!shows.data} />
      {shows.isLoading ? (
        <Loading />
      ) : shows.isError && !shows.data ? (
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

      <Modal visible={sheet} animationType="slide" transparent onRequestClose={() => setSheet(false)}>
        <View style={s.backdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setSheet(false)} accessibilityLabel="Close filters" />
          <SafeAreaView edges={['bottom']} style={s.sheet}>
            <View style={s.sheetHead}>
              <Text style={s.sheetTitle}>Filters</Text>
              <Pressable onPress={clear} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={s.clear}>Clear</Text>
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
              <Text style={s.label}>Genre</Text>
              <View style={s.wrap}>
                {(genres.data?.items ?? []).slice(0, 30).map((g) => (
                  <Chip key={g.name} label={g.name} active={filters.genres.includes(g.name.toLowerCase())} onPress={() => setFilters((f) => ({ ...f, genres: toggle(f.genres, g.name.toLowerCase()) }))} />
                ))}
              </View>
              <Text style={s.label}>Country</Text>
              <View style={s.wrap}>
                {(countries.data?.items ?? []).slice(0, 30).map((c) => (
                  <Chip key={c.code} label={c.name ?? c.code} active={filters.countries.includes(c.code.toLowerCase())} onPress={() => setFilters((f) => ({ ...f, countries: toggle(f.countries, c.code.toLowerCase()) }))} />
                ))}
              </View>
            </ScrollView>
            <Button label={shows.isFetching ? 'Updating…' : `Show ${total.toLocaleString()} shows`} onPress={() => setSheet(false)} />
          </SafeAreaView>
        </View>
      </Modal>
      <AdBanner />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  search: { backgroundColor: colors.surface, color: colors.text, fontFamily: fonts.body, fontSize: 16, paddingHorizontal: 16, minHeight: 48, borderRadius: radius.md },
  filterBtn: { minHeight: 48, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.surface2, flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  badge: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.bg, backgroundColor: colors.amber, minWidth: 20, textAlign: 'center', borderRadius: 10, overflow: 'hidden', paddingVertical: 1 },
  label: { fontFamily: fonts.heading, fontSize: 13, color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 },
  count: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  backdrop: { flex: 1, backgroundColor: 'rgba(5,6,16,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, gap: 12 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontFamily: fonts.heading, fontSize: 22, color: colors.text },
  clear: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.primaryLight },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
});
