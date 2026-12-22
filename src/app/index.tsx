import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router, useFocusEffect } from 'expo-router';

import { AnimatedTitle } from '../components/AnimatedTitle';
import { ChunkyButton } from '../components/ChunkyButton';
import { LEVEL_ORDER, LEVELS } from '../game/levels';
import { suggestedLevel, useProfile } from '../game/profile';
import { usePrivacySeen, useRulesSeen, useSoundOn } from '../game/settings';
import { loadBestScores, type BestScores } from '../game/storage';
import { colors } from '../theme';

export default function HomeScreen() {
  const [best, setBest] = useState<BestScores | null>(null);
  const soundOn = useSoundOn();
  const { loaded, profile } = useProfile();
  const rules = useRulesSeen();
  const privacy = usePrivacySeen();
  const forYou = suggestedLevel(profile);

  // Reload whenever we come back here, so new records show up.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadBestScores().then((scores) => active && setBest(scores));
      return () => {
        active = false;
      };
    }, []),
  );

  // First launch: the privacy notice (for grown-ups), the profile, then how
  // to play, once each. Blank screen while storage loads.
  if (!loaded || !rules.loaded || !privacy.loaded) return <View style={styles.safe} />;
  if (!privacy.seen) return <Redirect href="/privacy" />;
  if (!profile) return <Redirect href="/profile" />;
  if (!rules.seen) return <Redirect href="/rules" />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push('/me')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Profile and stats for ${profile.name}`}
          style={({ pressed }) => [styles.profileButton, pressed && styles.profileButtonPressed]}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{profile.name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.hello} numberOfLines={1}>
            Hi, {profile.name}!
          </Text>
          <Text style={styles.editIcon}>📊</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/settings')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={soundOn ? 'Settings' : 'Settings. Sound is off'}
          style={({ pressed }) => [styles.settingsButton, pressed && styles.settingsButtonPressed]}
        >
          <Text style={styles.settingsIcon}>⚙️</Text>
          {/* So a quiet game is never a mystery. */}
          {!soundOn && (
            <View style={styles.mutedBadge}>
              <Text style={styles.mutedBadgeText}>🔇</Text>
            </View>
          )}
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <AnimatedTitle />
        <Text style={styles.subtitle}>Pick a level and beat the clock!</Text>

        <View style={styles.levels}>
          {LEVEL_ORDER.map((level) => {
            const info = LEVELS[level];
            return (
              <ChunkyButton
                key={level}
                color={info.color}
                shade={info.shade}
                onPress={() => router.push({ pathname: '/game', params: { level } })}
                accessibilityLabel={`Play ${info.name}, ${info.ages}${level === forYou ? ', suggested for you' : ''}`}
              >
                <View style={styles.levelRow}>
                  <Text style={styles.levelEmoji}>{info.emoji}</Text>
                  <View style={styles.levelText}>
                    <View style={styles.levelNameRow}>
                      <Text style={styles.levelName}>{info.name}</Text>
                      {level === forYou && (
                        <View style={styles.forYou}>
                          <Text style={[styles.forYouText, { color: info.shade }]}>FOR YOU</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.levelDesc}>
                      {info.ages} · {info.skills}
                    </Text>
                  </View>
                  <View style={styles.bestBox}>
                    <Text style={styles.bestLabel}>BEST</Text>
                    <Text style={styles.bestValue}>{best ? best[level] : '–'}</Text>
                  </View>
                </View>
              </ChunkyButton>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  profileButton: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 48,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: 24,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 4,
  },
  profileButtonPressed: { borderBottomWidth: 2, marginTop: 2 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.shield,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '900' },
  hello: { flexShrink: 1, fontSize: 17, fontWeight: '900', color: colors.ink },
  editIcon: { fontSize: 14 },
  settingsButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsButtonPressed: { borderBottomWidth: 2, marginTop: 2 },
  settingsIcon: { fontSize: 22 },
  mutedBadge: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.line,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mutedBadgeText: { fontSize: 12 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 8,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  subtitle: { fontSize: 18, color: colors.muted, textAlign: 'center', fontWeight: '600', marginTop: 10, marginBottom: 20 },
  levels: { gap: 14 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 14, width: '100%' },
  levelEmoji: { fontSize: 38 },
  levelText: { flex: 1 },
  levelNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  levelName: { color: '#fff', fontSize: 26, fontWeight: '900' },
  forYou: { backgroundColor: '#fff', borderRadius: 8, paddingVertical: 2, paddingHorizontal: 7 },
  forYouText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  levelDesc: { color: 'rgba(255,255,255,0.92)', fontSize: 14, fontWeight: '700', marginTop: 2 },
  bestBox: {
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
    minWidth: 58,
  },
  bestLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  bestValue: { color: '#fff', fontSize: 22, fontWeight: '900' },
});
