import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';

import { ChunkyButton } from '../components/ChunkyButton';
import { LEVEL_ORDER, LEVELS } from '../game/levels';
import { MAX_AGE, MIN_AGE, ageThisYear, choiceFromProfile, useProfile } from '../game/profile';
import type { Kind } from '../game/questions';
import { EMPTY_STATS, loadStats, resetStats, type Stats } from '../game/stats';
import { loadBestScores, resetBestScores, type BestScores } from '../game/storage';
import { colors } from '../theme';

/** Kinds of question, in the order shown, with kid-friendly names. */
const KINDS: { kind: Kind; icon: string; name: string }[] = [
  { kind: 'add', icon: '+', name: 'Adding' },
  { kind: 'sub', icon: '−', name: 'Taking away' },
  { kind: 'mul', icon: '×', name: 'Times' },
  { kind: 'div', icon: '÷', name: 'Dividing' },
  { kind: 'missing', icon: '?', name: 'Missing numbers' },
  { kind: 'sign', icon: '±', name: 'Missing signs' },
  { kind: 'order', icon: '( )', name: 'Order of operations' },
  { kind: 'power', icon: 'x²', name: 'Powers' },
  { kind: 'root', icon: '√', name: 'Roots' },
];

const STRONG = 80; // % right: green from here, orange below ("practice this")
const MIN_FOR_COLOR = 5; // fewer answers than this: grey, too early to tell

function formatTime(ms: number): string {
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return '<1 min';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** The player's profile and "My stats", from the profile button on the home screen. */
export default function MeScreen() {
  const { profile } = useProfile();
  const [stats, setStats] = useState<Stats | null>(null);
  const [best, setBest] = useState<BestScores | null>(null);

  // Reload whenever we come back here (e.g. after editing the profile).
  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([loadStats(), loadBestScores()]).then(([s, b]) => {
        if (!active) return;
        setStats(s);
        setBest(b);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const confirmReset = () => {
    Alert.alert('Reset stats?', 'This clears all stats and the best scores for every level. It can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          await Promise.all([resetStats(), resetBestScores()]);
          setStats({ ...EMPTY_STATS });
          setBest({ easy: 0, medium: 0, hard: 0 });
        },
      },
    ]);
  };

  const choice = choiceFromProfile(profile);
  const ageText =
    choice === 'younger'
      ? `Younger than ${MIN_AGE}`
      : choice === 'older'
        ? `Older than ${MAX_AGE}`
        : profile
          ? `${ageThisYear(profile.birthYear)} this year`
          : '';

  const s = stats ?? EMPTY_STATS;
  const kinds = KINDS.filter(({ kind }) => {
    const t = s.byKind[kind];
    return t && t.right + t.wrong > 0;
  });
  const maxRecent = Math.max(1, ...s.recent.map((g) => g.points));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
          <Text style={styles.headerLink}>← Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Who */}
        <View style={styles.card}>
          <View style={styles.who}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{profile?.name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.whoText}>
              <Text style={styles.name} numberOfLines={1}>
                {profile?.name}
              </Text>
              <Text style={styles.age}>{ageText}</Text>
            </View>
          </View>
          <ChunkyButton
            color={colors.card}
            shade={colors.line}
            onPress={() => router.push({ pathname: '/profile', params: { edit: 1 } })}
            style={styles.editButton}
          >
            <Text style={styles.editText}>✏️ Edit</Text>
          </ChunkyButton>
        </View>

        <Text style={styles.sectionTitle}>📊 My stats</Text>

        {stats && s.games === 0 ? (
          <View style={[styles.card, styles.empty]}>
            <Text style={styles.emptyEmoji}>🪄</Text>
            <Text style={styles.emptyText}>Play a game and your stats will appear here!</Text>
          </View>
        ) : (
          stats && (
            <>
              {/* Totals */}
              <View style={styles.tiles}>
                <Tile emoji="🎮" value={s.games} label={s.games === 1 ? 'game' : 'games'} />
                <Tile emoji="✅" value={s.right} label="right answers" />
                <Tile emoji="⭐" value={s.stars} label="stars" />
                <Tile emoji="✨" value={s.magic} label="magic questions" />
                <Tile emoji="🛡️" value={s.shields} label="shields" />
                <Tile emoji="⏱" value={formatTime(s.playMs)} label="played" />
              </View>

              {/* Records */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🏆 Records</Text>
                {LEVEL_ORDER.map((level) => (
                  <Row key={level} label={`${LEVELS[level].emoji} ${LEVELS[level].name} best`} value={best ? best[level] : 0} />
                ))}
                <Row label="🔥 Longest streak" value={s.bestStreak} />
              </View>

              {/* How I'm doing */}
              {kinds.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>💪 How I&apos;m doing</Text>
                  {kinds.map(({ kind, icon, name }) => {
                    const t = s.byKind[kind]!;
                    const total = t.right + t.wrong;
                    const pct = Math.round((t.right / total) * 100);
                    const color = total < MIN_FOR_COLOR ? colors.muted : pct >= STRONG ? colors.right : colors.streak;
                    return (
                      <View
                        key={kind}
                        style={styles.skill}
                        accessible
                        accessibilityLabel={`${name}: ${pct}% right, ${total} answers`}
                      >
                        <View style={styles.skillTop}>
                          <Text style={styles.skillName}>
                            <Text style={styles.skillIcon}>{icon}</Text> {name}
                          </Text>
                          <Text style={[styles.skillPct, { color }]}>
                            {pct}% <Text style={styles.skillCount}>({total})</Text>
                          </Text>
                        </View>
                        <View style={styles.track}>
                          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
                        </View>
                      </View>
                    );
                  })}
                  <Text style={styles.legend}>
                    <Text style={{ color: colors.right }}>●</Text> strong ·{' '}
                    <Text style={{ color: colors.streak }}>●</Text> practice this ·{' '}
                    <Text style={{ color: colors.muted }}>●</Text> just started
                  </Text>
                </View>
              )}

              {/* Last games */}
              {s.recent.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>📈 Last {s.recent.length === 1 ? 'game' : `${s.recent.length} games`}</Text>
                  <View style={styles.chart} accessible accessibilityLabel={`Points in the last games: ${s.recent.map((g) => g.points).join(', ')}`}>
                    {s.recent.map((g, i) => (
                      <View key={i} style={styles.barSlot}>
                        <Text style={styles.barValue}>{g.points}</Text>
                        <View
                          style={[
                            styles.bar,
                            { height: Math.max(4, (g.points / maxRecent) * 80), backgroundColor: LEVELS[g.level].color },
                          ]}
                        />
                        <Text style={styles.barLevel}>{LEVELS[g.level].emoji}</Text>
                      </View>
                    ))}
                  </View>
                  <Text style={styles.legend}>Points per game, newest on the right</Text>
                </View>
              )}

              <Pressable onPress={confirmReset} hitSlop={10} accessibilityRole="button" style={styles.reset}>
                <Text style={styles.resetText}>Reset stats</Text>
              </Pressable>
            </>
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Tile({ emoji, value, label }: { emoji: string; value: number | string; label: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={styles.tileEmoji}>{emoji}</Text>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.tileLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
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
  content: { padding: 20, gap: 14, width: '100%', maxWidth: 520, alignSelf: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 5,
    padding: 16,
    gap: 10,
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.shield,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: '900' },
  whoText: { flex: 1 },
  name: { fontSize: 26, fontWeight: '900', color: colors.ink },
  age: { fontSize: 15, fontWeight: '700', color: colors.muted },
  editButton: { borderWidth: 2, borderColor: colors.line, paddingVertical: 10 },
  editText: { fontSize: 18, fontWeight: '900', color: colors.ink },
  sectionTitle: { fontSize: 22, fontWeight: '900', color: colors.ink, marginTop: 6 },
  empty: { alignItems: 'center', paddingVertical: 28 },
  emptyEmoji: { fontSize: 44 },
  emptyText: { fontSize: 17, fontWeight: '700', color: colors.muted, textAlign: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  tileEmoji: { fontSize: 22 },
  tileValue: { fontSize: 22, fontWeight: '900', color: colors.ink, marginTop: 2 },
  tileLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, textAlign: 'center' },
  cardTitle: { fontSize: 18, fontWeight: '900', color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { fontSize: 16, fontWeight: '700', color: colors.ink },
  rowValue: { fontSize: 18, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  skill: { gap: 4 },
  skillTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  skillName: { fontSize: 15, fontWeight: '800', color: colors.ink, flexShrink: 1 },
  skillIcon: { fontWeight: '900', color: colors.muted },
  skillPct: { fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  skillCount: { fontSize: 12, fontWeight: '700', color: colors.muted },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  legend: { fontSize: 12, fontWeight: '700', color: colors.muted, textAlign: 'center' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 124 },
  barSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  barValue: { fontSize: 11, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  bar: { width: '100%', maxWidth: 26, borderRadius: 6 },
  barLevel: { fontSize: 12 },
  reset: { alignSelf: 'center', paddingVertical: 10 },
  resetText: { fontSize: 15, fontWeight: '800', color: colors.wrong },
});
