import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';

/** Shown above a list when a refresh failed but we still have saved data to show. */
export function OfflineNotice({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <View accessibilityRole="alert" style={s.box}>
      <Text style={s.text}>You're offline. Showing what was saved on this phone.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: { marginHorizontal: 20, marginBottom: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.surface2 },
  text: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.amber },
});
