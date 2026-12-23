import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { deleteMyData, deviceTimeZone } from '../../src/api/client';
import { useMe } from '../../src/api/hooks';
import type { NotifyMode } from '../../src/api/types';
import { Chip, Header } from '../../src/components/ui';
import { clearPersistedCache } from '../../src/lib/cache';
import { resetPrefs, updatePrefs, usePrefs } from '../../src/lib/prefs';
import { clearPushToken } from '../../src/lib/push';
import { colors, fonts, radius } from '../../src/theme';

const SITE = 'https://mytvcal.app';
const NOTIFY: { v: NotifyMode; label: string }[] = [
  { v: 'before', label: 'Before it airs' },
  { v: 'after', label: 'After it aired' },
  { v: 'both', label: 'Both' },
  { v: 'off', label: 'Off' },
];
const LEADS = [{ v: 15, label: '15 min' }, { v: 60, label: '1 hour' }, { v: 180, label: '3 hours' }, { v: 1440, label: '1 day' }];

function LinkRow({ label, onPress, hint }: { label: string; onPress: () => void; hint?: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={s.linkRow}>
      <Text style={s.linkText}>{label}</Text>
      <Text style={s.hint}>{hint ?? '↗'}</Text>
    </Pressable>
  );
}

export default function Settings() {
  const prefs = usePrefs();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void Notifications.getPermissionsAsync().then((p) => setAllowed(p.granted));
  }, []);

  const confirmDelete = () =>
    Alert.alert(
      'Delete my data?',
      'This removes the shows you follow, your reminders and your calendar feed from our server and from this phone. It cannot be undone. The app will start fresh.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearPushToken();
              await deleteMyData();
              if (Platform.OS !== 'web') await Notifications.cancelAllScheduledNotificationsAsync();
              await resetPrefs();
              await clearPersistedCache();
              qc.clear();
              Alert.alert('Done', 'Your data has been deleted.');
            } catch {
              Alert.alert("Couldn't delete", 'Check your connection and try again. If it keeps failing, email support@mytvcal.app.');
            }
          },
        },
      ],
    );

  const version = Constants.expoConfig?.version ?? '';
  const feed = me?.feedUrl.replace(/^https?:/, 'webcal:');

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <View style={s.card}>
          <Text style={s.label}>Default reminders</Text>
          <Text style={s.hint}>Used when you follow a new show. Each show can be changed on its own page.</Text>
          <View style={s.wrap}>{NOTIFY.map((o) => <Chip key={o.v} label={o.label} active={prefs.notify === o.v} onPress={() => void updatePrefs({ notify: o.v })} />)}</View>
          {prefs.notify === 'before' || prefs.notify === 'both' ? (
            <>
              <Text style={s.sub}>How long before</Text>
              <View style={s.wrap}>{LEADS.map((o) => <Chip key={o.v} label={o.label} active={prefs.leadMinutes === o.v} onPress={() => void updatePrefs({ leadMinutes: o.v })} />)}</View>
            </>
          ) : null}
        </View>

        <View style={s.card}>
          <Text style={s.label}>Notifications</Text>
          <Text style={s.body}>
            {allowed === null ? 'Allow notifications to get reminders.' : allowed ? 'Allowed. You will get reminders and alerts when an air time changes.' : 'Off for this app. Turn them on to get reminders.'}
          </Text>
          {Platform.OS !== 'web' ? <LinkRow label="Open phone settings" hint="›" onPress={() => void Linking.openSettings()} /> : null}
          <Text style={s.sub}>Time zone</Text>
          <Text style={s.body}>{me?.timezone ?? deviceTimeZone()} (follows your phone, also when you travel)</Text>
        </View>

        {feed ? (
          <View style={s.card}>
            <Text style={s.label}>Calendar feed</Text>
            <Text style={s.hint}>Subscribe once and episodes appear and move by themselves in your calendar app. What it contains follows each show's calendar setting.</Text>
            <LinkRow label="Subscribe in my calendar app" hint="›" onPress={() => void Linking.openURL(feed).catch(() => undefined)} />
          </View>
        ) : null}

        <View style={s.card}>
          <Text style={s.label}>Help and legal</Text>
          <LinkRow label="Support" onPress={() => void Linking.openURL(`${SITE}/support.html`)} />
          <LinkRow label="Privacy policy" onPress={() => void Linking.openURL(`${SITE}/privacy.html`)} />
          <LinkRow label="Terms of use" onPress={() => void Linking.openURL(`${SITE}/terms.html`)} />
          <LinkRow label="Website" onPress={() => void Linking.openURL(SITE)} />
          {Platform.OS === 'web' ? null : (
            <LinkRow
              label="Rate myTVcal"
              onPress={() =>
                void Linking.openURL(
                  Platform.OS === 'ios'
                    ? 'itms-apps://itunes.apple.com/app/id6842915428?action=write-review'
                    : 'https://play.google.com/store/apps/details?id=app.mytvcal.mobile',
                )
              }
            />
          )}
        </View>

        <View style={s.card}>
          <Text style={s.label}>About</Text>
          <Text style={s.body}>myTVcal {version}</Text>
          <Text style={s.hint}>TV schedule data from TVmaze (tvmaze.com), used under CC BY-SA. Where-to-watch data from JustWatch, via TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</Text>
          <LinkRow label="TVmaze" onPress={() => void Linking.openURL('https://www.tvmaze.com')} />
        </View>

        <View style={s.card}>
          <Text style={s.label}>Your data</Text>
          <Text style={s.hint}>There is no account. The app only stores a random ID, your time zone and the shows you follow.</Text>
          <Pressable accessibilityRole="button" onPress={confirmDelete} style={s.danger}>
            <Text style={s.dangerText}>Delete my data</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 16, gap: 10 },
  label: { fontFamily: fonts.heading, fontSize: 13, color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 },
  sub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted, marginTop: 4 },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.text, lineHeight: 22 },
  hint: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, lineHeight: 19 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  linkText: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.primaryLight },
  danger: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.danger, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  dangerText: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.danger },
});
