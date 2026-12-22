import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { ChunkyButton } from '../components/ChunkyButton';
import { setSoundOn, useSoundOn } from '../game/settings';
import { colors } from '../theme';

/** Sound, how to play, and the profile, from the ⚙️ button on the home screen. */
export default function SettingsScreen() {
  const soundOn = useSoundOn();

  const toggleSound = () => {
    setSoundOn(!soundOn);
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
          <Text style={styles.headerLink}>← Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Row
          emoji={soundOn ? '🔊' : '🔇'}
          label="Sound"
          onPress={toggleSound}
          accessibilityLabel={soundOn ? 'Sound is on. Tap to mute' : 'Sound is off. Tap to turn on'}
        >
          <View style={[styles.toggle, soundOn ? styles.toggleOn : styles.toggleOff]}>
            <Text style={[styles.toggleText, !soundOn && styles.toggleTextOff]}>{soundOn ? 'ON' : 'OFF'}</Text>
          </View>
        </Row>

        <Row
          emoji="📖"
          label="How to play"
          onPress={() => router.push({ pathname: '/rules', params: { from: 'settings' } })}
        >
          <Text style={styles.chevron}>›</Text>
        </Row>

        <Row emoji="👤" label="Profile & stats" onPress={() => router.push('/me')}>
          <Text style={styles.chevron}>›</Text>
        </Row>

        <Row
          emoji="🔒"
          label="Privacy"
          onPress={() => router.push({ pathname: '/privacy', params: { from: 'settings' } })}
        >
          <Text style={styles.chevron}>›</Text>
        </Row>

        <Text style={styles.note}>
          Sound also follows the phone&apos;s silent switch. You can mute it from the pause menu too.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({
  emoji,
  label,
  onPress,
  accessibilityLabel,
  children,
}: {
  emoji: string;
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  children: ReactNode;
}) {
  return (
    <ChunkyButton
      color={colors.card}
      shade={colors.line}
      onPress={onPress}
      style={styles.row}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <View style={styles.rowInner}>
        <Text style={styles.rowEmoji}>{emoji}</Text>
        <Text style={styles.rowLabel}>{label}</Text>
        {children}
      </View>
    </ChunkyButton>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    minHeight: 40,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  headerLink: { fontSize: 17, fontWeight: '800', color: colors.muted, width: 70 },
  headerTitle: { fontSize: 20, fontWeight: '900', color: colors.ink },
  headerSpacer: { width: 70 },
  content: {
    padding: 24,
    gap: 14,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  row: { borderWidth: 2, borderColor: colors.line, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 20 },
  rowInner: { flexDirection: 'row', alignItems: 'center', gap: 14, width: '100%' },
  rowEmoji: { fontSize: 26 },
  rowLabel: { flex: 1, fontSize: 20, fontWeight: '900', color: colors.ink },
  chevron: { fontSize: 30, fontWeight: '900', color: colors.muted, marginTop: -4 },
  toggle: { borderRadius: 12, paddingVertical: 6, paddingHorizontal: 12, minWidth: 58, alignItems: 'center' },
  toggleOn: { backgroundColor: colors.right },
  toggleOff: { backgroundColor: colors.line },
  toggleText: { fontSize: 14, fontWeight: '900', color: '#fff', letterSpacing: 1 },
  toggleTextOff: { color: colors.muted },
  note: { fontSize: 14, fontWeight: '600', color: colors.muted, textAlign: 'center', marginTop: 6 },
});
