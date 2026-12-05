import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFollow, useShow, useWatch } from '../../src/api/hooks';
import type { CalendarMode, Episode, FollowSettings, NotifyMode } from '../../src/api/types';
import { Button, Chip, Loading, Message } from '../../src/components/ui';
import { addEpisodeToCalendar } from '../../src/lib/calendar';
import { ensureNotificationPermission, scheduleTestReminder } from '../../src/lib/notify';
import { usePrefs } from '../../src/lib/prefs';
import { countdown, whenLabel } from '../../src/lib/when';
import { colors, fonts, radius } from '../../src/theme';

const NOTIFY: { v: NotifyMode; label: string }[] = [
  { v: 'before', label: 'Before it airs' },
  { v: 'after', label: 'After it aired' },
  { v: 'both', label: 'Both' },
  { v: 'off', label: 'Off' },
];
const CAL: { v: CalendarMode; label: string }[] = [
  { v: 'next', label: 'Next episode' },
  { v: 'all', label: 'All episodes' },
  { v: 'none', label: 'Not in calendar' },
];
const LEADS = [{ v: 15, label: '15 min' }, { v: 60, label: '1 hour' }, { v: 180, label: '3 hours' }, { v: 1440, label: '1 day' }];

function EpisodeLine({ ep, strong }: { ep: Episode; strong?: boolean }) {
  return (
    <View style={s.epRow}>
      <View style={{ flex: 1 }}>
        <Text style={[s.epTitle, strong && { fontSize: 17 }]} numberOfLines={2}>{ep.code} · {ep.title}</Text>
        <Text style={s.epWhen}>{whenLabel(ep)}</Text>
      </View>
      <Text style={s.epCount}>{countdown(ep)}</Text>
    </View>
  );
}

export default function ShowScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const showId = Number(id);
  const { data: show, isLoading, isError, refetch } = useShow(showId);
  const { save, remove } = useFollow(showId);
  const watch = useWatch(showId);
  const prefs = usePrefs();
  const [settings, setSettings] = useState<FollowSettings>(prefs);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (show?.following) setSettings(show.following);
    else if (!touched) setSettings(prefs);
  }, [show?.following, prefs, touched]);

  if (isLoading) return <Loading />;
  if (isError || !show) return <Message title="Couldn't load this show" action={<Button label="Try again" onPress={() => void refetch()} />} />;

  const following = !!show.following;
  const update = (patch: Partial<FollowSettings>) => {
    const next = { ...settings, ...patch };
    setTouched(true);
    setSettings(next);
    if (following) save.mutate(next);
  };
  const meta = [show.network, show.country?.name, show.premiered?.slice(0, 4), show.status].filter(Boolean).join('  ·  ');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={s.back}>
          <Text style={s.backText}>‹ Back</Text>
        </Pressable>
        <View style={s.top}>
          {show.imageUrl ? <Image source={{ uri: show.imageUrl }} style={s.poster} contentFit="cover" transition={150} /> : <View style={[s.poster, { backgroundColor: colors.surface2 }]} />}
          <View style={{ flex: 1, gap: 6, justifyContent: 'flex-end' }}>
            <Text style={s.title}>{show.title}</Text>
            {meta ? <Text style={s.meta}>{meta}</Text> : null}
            {show.rating ? <Text style={s.rating}>★ {show.rating.toFixed(1)}</Text> : null}
          </View>
        </View>

        <View style={s.pad}>
          <View style={s.genres}>{show.genres.map((g) => <Text key={g} style={s.genre}>{g}</Text>)}</View>

          {show.network ? (
            <View style={s.card}>
              <Text style={s.cardLabel}>Airs on</Text>
              <Text style={s.airsOn}>{show.network}</Text>
              {show.country?.name ? <Text style={s.meta}>{show.country.name}</Text> : null}
            </View>
          ) : null}

          {show.next ? (
            <View style={s.card}>
              <Text style={s.cardLabel}>Next episode</Text>
              <EpisodeLine ep={show.next} strong />
              <Button
                kind="secondary"
                label="Add to my calendar"
                onPress={() => void addEpisodeToCalendar(show.title, show.next!, settings.leadMinutes).catch(() => undefined)}
              />
            </View>
          ) : (
            <View style={s.card}><Text style={s.meta}>No upcoming episodes announced yet.</Text></View>
          )}

          {following ? (
            <Button label="Following ✓  (tap to unfollow)" kind="secondary" busy={remove.isPending} onPress={() => remove.mutate()} />
          ) : (
            <Button
              label="Follow this show"
              busy={save.isPending}
              onPress={() => {
                if (settings.notify !== 'off') void ensureNotificationPermission();
                save.mutate(settings);
              }}
            />
          )}

          {save.isError || remove.isError ? (
            <Text style={s.error}>Couldn't save that change. Check your connection and try again.</Text>
          ) : null}

          <View style={s.card}>
            <Text style={s.cardLabel}>Remind me</Text>
            <View style={s.wrap}>{NOTIFY.map((o) => <Chip key={o.v} label={o.label} active={settings.notify === o.v} onPress={() => update({ notify: o.v })} />)}</View>
            {settings.notify === 'before' || settings.notify === 'both' ? (
              <>
                <Text style={s.sub}>How long before</Text>
                <View style={s.wrap}>{LEADS.map((o) => <Chip key={o.v} label={o.label} active={settings.leadMinutes === o.v} onPress={() => update({ leadMinutes: o.v })} />)}</View>
              </>
            ) : null}
            <Text style={s.sub}>Calendar feed</Text>
            <View style={s.wrap}>{CAL.map((o) => <Chip key={o.v} label={o.label} active={settings.calendar === o.v} onPress={() => update({ calendar: o.v })} />)}</View>
            {!following ? <Text style={s.hint}>Choose your options, then follow the show to save them.</Text> : null}
          </View>

          {watch.data?.enabled ? (
            <View style={s.card}>
              <Text style={s.cardLabel}>Where to watch ({watch.data.region})</Text>
              {watch.data.providers.length ? (
                <>
                  <View style={s.providers}>
                    {watch.data.providers.slice(0, 8).map((p) => (
                      <View key={p.id} style={s.provider} accessible accessibilityLabel={`${p.name}, ${p.type === 'stream' ? 'streaming' : p.type === 'rent' ? 'rent' : 'buy'}`}>
                        {p.logoUrl ? <Image source={{ uri: p.logoUrl }} style={s.logo} contentFit="cover" /> : <View style={[s.logo, { backgroundColor: colors.surface2 }]} />}
                        <Text style={s.providerName} numberOfLines={1}>{p.name}</Text>
                        <Text style={s.providerType}>{p.type === 'stream' ? 'Stream' : p.type === 'rent' ? 'Rent' : 'Buy'}</Text>
                      </View>
                    ))}
                  </View>
                  {watch.data.link ? <Button kind="secondary" label="See all options" onPress={() => void Linking.openURL(watch.data!.link!)} /> : null}
                </>
              ) : (
                <Text style={s.meta}>No streaming services found for this country yet.</Text>
              )}
              <Text style={s.hint}>{watch.data.attribution}</Text>
            </View>
          ) : null}

          {show.upcoming.length ? (
            <View style={s.card}>
              <Text style={s.cardLabel}>Coming up</Text>
              {show.upcoming.map((e) => <EpisodeLine key={e.id} ep={e} />)}
            </View>
          ) : null}

          {show.summary ? <Text style={s.summary}>{show.summary}</Text> : null}

          <Button
            kind="secondary"
            label="Share this show"
            onPress={() => {
              const when = show.next ? `Next episode ${show.next.code}: ${whenLabel(show.next)}.` : '';
              const message = [`${show.title}${show.premiered ? ` (${show.premiered.slice(0, 4)})` : ''} ${when}`.trim(), show.imdbUrl, 'Never miss an episode: myTVcal, https://mytvcal.app'].filter(Boolean).join('\n');
              void Share.share({ message, ...(show.imdbUrl ? { url: show.imdbUrl } : {}) }).catch(() => undefined);
            }}
          />

          <Pressable
            accessibilityRole="button"
            style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}
            onPress={async () => {
              const ok = await scheduleTestReminder(show.title, show.id).catch(() => false);
              Alert.alert(ok ? 'Test reminder scheduled' : 'Notifications are off', ok ? 'Lock your phone: it arrives in about a minute.' : 'Allow notifications for this app in Settings.');
            }}
          >
            <Text style={s.hint}>Send me a test reminder</Text>
          </Pressable>

          {show.links.length ? (
            <View style={s.card}>
              <Text style={s.cardLabel}>Links</Text>
              {show.links.map((l) => (
                <Pressable key={l.url} accessibilityRole="link" accessibilityLabel={l.label} onPress={() => void Linking.openURL(l.url)} style={s.linkRow}>
                  <Text style={s.linkText}>{l.label}</Text>
                  <Text style={s.linkText}>↗</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            {show.imdbUrl ? <Button style={{ flex: 1 }} kind="secondary" label="IMDb" onPress={() => void Linking.openURL(show.imdbUrl!)} /> : null}
            <Button style={{ flex: 1 }} kind="secondary" label="Trailer" onPress={() => void Linking.openURL(show.trailerUrl)} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  back: { paddingHorizontal: 20, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  backText: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.primaryLight },
  top: { flexDirection: 'row', gap: 16, paddingHorizontal: 20 },
  poster: { width: 120, height: 174, borderRadius: radius.md },
  title: { fontFamily: fonts.heading, fontSize: 26, color: colors.text, letterSpacing: -0.5 },
  meta: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  rating: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.amber },
  pad: { padding: 20, gap: 16 },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genre: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.primaryLight, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, overflow: 'hidden' },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 16, gap: 10 },
  cardLabel: { fontFamily: fonts.heading, fontSize: 13, color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 },
  sub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted, marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  error: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.danger },
  airsOn: { fontFamily: fonts.heading, fontSize: 22, color: colors.text },
  providers: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  provider: { width: 72, alignItems: 'center', gap: 4 },
  logo: { width: 48, height: 48, borderRadius: 12 },
  providerName: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.text, textAlign: 'center' },
  providerType: { fontFamily: fonts.body, fontSize: 11, color: colors.muted },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  linkText: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.primaryLight },
  hint: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  epRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  epTitle: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  epWhen: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2 },
  epCount: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.amber },
  summary: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, lineHeight: 23 },
});
