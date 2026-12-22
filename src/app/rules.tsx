import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { PopIn } from '../components/Animations';
import { ChunkyButton } from '../components/ChunkyButton';
import {
  ACCURACY_GOAL,
  BONUS_SECONDS,
  GOLDEN_POINTS,
  LEVELS,
  MAX_SECONDS,
  PENALTY_SECONDS,
  SHIELD_SECONDS,
  SHIELD_STREAK,
  START_SECONDS,
} from '../game/levels';
import { markRulesSeen } from '../game/settings';
import { colors } from '../theme';

const RULES = [
  { emoji: '⏱', color: LEVELS.medium.color, title: 'Beat the clock', text: `You start with ${START_SECONDS} seconds.` },
  {
    emoji: '✅',
    color: colors.right,
    title: 'Right answer',
    text: `+${BONUS_SECONDS} seconds. The clock holds up to ${MAX_SECONDS}.`,
  },
  { emoji: '❌', color: colors.wrong, title: 'Wrong answer', text: `−${PENALTY_SECONDS} seconds, so think before you tap!` },
  {
    emoji: '🛡️',
    color: colors.shield,
    title: 'Shield',
    text: `${SHIELD_STREAK} right in a row: no time lost for ${SHIELD_SECONDS} seconds.`,
  },
  {
    emoji: '✨',
    color: colors.goldShade,
    title: 'Magic questions',
    text: `Sometimes a question turns gold. Get it right for ${GOLDEN_POINTS} points!`,
  },
  {
    emoji: '⭐',
    color: colors.goldShade,
    title: 'Three stars',
    text: `One for enough points, one for at least ${ACCURACY_GOAL}% right, one for a shield.`,
  },
  { emoji: '⏸', color: LEVELS.hard.color, title: 'Need a break?', text: 'Tap pause anytime. The clock stops too.' },
];

const GO = { color: '#22A06B', shade: '#17784F' };

/**
 * How to play. Shown once after the profile on first launch (the last
 * onboarding step), and from Settings anytime (`from=settings`).
 */
export default function RulesScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromSettings = from === 'settings';

  const done = () => {
    markRulesSeen();
    if (fromSettings && router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        {fromSettings ? (
          <Pressable onPress={done} hitSlop={12} accessibilityRole="button">
            <Text style={styles.headerLink}>← Back</Text>
          </Pressable>
        ) : (
          <View />
        )}
        {!fromSettings && (
          <View style={styles.dots}>
            <View style={[styles.dot, styles.dotOn]} />
            <View style={[styles.dot, styles.dotOn]} />
            <View style={[styles.dot, styles.dotOn]} />
          </View>
        )}
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <PopIn style={styles.step}>
          <Text style={styles.emoji}>📖</Text>
          <Text style={styles.title}>How to play</Text>
          <Text style={styles.subtitle}>Answer as many as you can before time runs out.</Text>

          <View style={styles.list}>
            {RULES.map((rule) => (
              <View key={rule.title} style={styles.rule}>
                <View style={[styles.ruleIcon, { backgroundColor: `${rule.color}22` }]}>
                  <Text style={styles.ruleEmoji}>{rule.emoji}</Text>
                </View>
                <View style={styles.ruleBody}>
                  <Text style={[styles.ruleTitle, { color: rule.color }]}>{rule.title}</Text>
                  <Text style={styles.ruleText}>{rule.text}</Text>
                </View>
              </View>
            ))}
          </View>

          <ChunkyButton color={GO.color} shade={GO.shade} onPress={done} style={styles.mainButton}>
            <Text style={styles.mainButtonText}>{fromSettings ? 'Got it' : "Let's play!"}</Text>
          </ChunkyButton>
        </PopIn>
      </ScrollView>
    </SafeAreaView>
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
  headerLink: { fontSize: 17, fontWeight: '800', color: colors.muted },
  headerSpacer: { width: 56 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.ink },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  step: { alignItems: 'stretch', gap: 14 },
  emoji: { fontSize: 64, textAlign: 'center' },
  title: { fontSize: 30, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  subtitle: { fontSize: 17, fontWeight: '600', color: colors.muted, textAlign: 'center', marginBottom: 6 },
  list: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 5,
    padding: 16,
    gap: 14,
  },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  ruleIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  ruleEmoji: { fontSize: 24 },
  ruleBody: { flex: 1 },
  ruleTitle: { fontSize: 17, fontWeight: '900' },
  ruleText: { fontSize: 15, fontWeight: '600', color: colors.ink, marginTop: 1 },
  mainButton: { marginTop: 6 },
  mainButtonText: { color: '#fff', fontSize: 24, fontWeight: '900' },
});
