import { useEffect, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { PopIn } from '../components/Animations';
import { ChunkyButton } from '../components/ChunkyButton';
import { Confetti } from '../components/Confetti';
import { LEVELS, isLevel, starGoals, type Level, type StarGoal } from '../game/levels';
import { useProfile } from '../game/profile';
import { useResultSounds } from '../game/sounds';
import { colors } from '../theme';

const FIRST_STAR_MS = 450;
const STAR_GAP_MS = 380;

function cheer(score: number, stars: number, isNew: boolean, name?: string): { emoji: string; text: string } {
  const n = name ? `, ${name}` : '';
  if (isNew) return { emoji: '🏆', text: `Abracadabra! New record${n}!` };
  if (stars === 3) return { emoji: '🧙', text: `Math wizard${n}!` };
  if (stars === 2) return { emoji: '🎉', text: `Great job${n}!` };
  if (stars === 1) return { emoji: '👍', text: `Good job${n}!` };
  if (score === 0) return { emoji: '🌱', text: `Nice try${n}! Have another go.` };
  return { emoji: '💪', text: `Good start${n}!` };
}

export default function ResultsScreen() {
  const p = useLocalSearchParams<{
    level?: string;
    score?: string;
    correct?: string;
    wrong?: string;
    streak?: string;
    best?: string;
    isNew?: string;
    early?: string;
  }>();
  const level: Level = isLevel(p.level) ? p.level : 'easy';
  const info = LEVELS[level];
  const score = Number(p.score) || 0; // points
  const correct = p.correct === undefined ? score : Number(p.correct) || 0;
  const wrong = Number(p.wrong) || 0;
  const bestStreak = Number(p.streak) || 0;
  const best = Number(p.best) || 0;
  const isNew = p.isNew === '1';
  const endedEarly = p.early === '1';

  const total = correct + wrong;
  // One star per goal: points, accuracy, shield.
  const goals = starGoals(level, { points: score, correct, wrong, bestStreak });
  const stars = goals.filter((g) => g.earned).length;
  // Earned stars pop in left to right, one after another.
  const popDelay = (index: number) =>
    FIRST_STAR_MS + goals.slice(0, index).filter((g) => g.earned).length * STAR_GAP_MS;
  const { profile } = useProfile();
  const { emoji, text } = cheer(score, stars, isNew, profile?.name);

  // Stars ding in one by one, then the fanfare and confetti for a new record.
  const sounds = useResultSounds();
  const [confetti, setConfetti] = useState(false);
  useEffect(() => {
    const timers = Array.from({ length: stars }, (_, i) =>
      setTimeout(() => {
        sounds.playStar(i);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }, FIRST_STAR_MS + i * STAR_GAP_MS),
    );
    if (isNew) {
      timers.push(
        setTimeout(() => {
          setConfetti(true);
          sounds.playRecord();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }, FIRST_STAR_MS + stars * STAR_GAP_MS),
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [stars, isNew, sounds]);

  const goHome = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <SafeAreaView style={styles.safe}>
      {/* Scrolls only if a small screen can't fit it all, so the buttons are never hidden. */}
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <PopIn style={styles.card}>
          {stars === 3 ? (
            // 3 stars: the level's animal gets a magician's hat 🎩, right after the last star.
            <HatMascot animal={info.emoji} delay={popDelay(2) + 250} />
          ) : (
            <Text style={styles.emoji}>{emoji}</Text>
          )}
          <Text style={styles.cheer}>{text}</Text>

          <Text style={[styles.score, { color: info.color }]}>{score}</Text>
          <Text style={styles.scoreLabel}>{score === 1 ? 'point' : 'points'}</Text>
          {endedEarly && (
            <View style={styles.earlyTag}>
              <Text style={styles.earlyText}>Game ended early</Text>
            </View>
          )}

          <View style={styles.stars}>
            {goals.map((goal, i) => (
              <GoalStar key={goal.key} goal={goal} delay={popDelay(i)} />
            ))}
          </View>

          <View style={styles.stats}>
            <Stat label="Level" value={`${info.emoji} ${info.name}`} />
            <Stat label="Right" value={total ? `${correct} of ${total}` : '–'} />
            <Stat label="Best" value={String(best)} />
          </View>
        </PopIn>

        <View style={styles.buttons}>
          <ChunkyButton
            color={info.color}
            shade={info.shade}
            onPress={() => router.replace({ pathname: '/game', params: { level } })}
          >
            <Text style={styles.buttonText}>Play again</Text>
          </ChunkyButton>
          <ChunkyButton color="#FFFFFF" shade={colors.line} onPress={goHome} style={styles.secondary}>
            <Text style={[styles.buttonText, { color: colors.ink }]}>Choose level</Text>
          </ChunkyButton>
        </View>
      </ScrollView>
      {confetti && <Confetti />}
    </SafeAreaView>
  );
}

/** The level's animal, with a magician's hat that drops onto its head. */
function HatMascot({ animal, delay }: { animal: string; delay: number }) {
  const [drop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(drop, { toValue: 1, friction: 4, tension: 110, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [drop, delay]);

  const hatStyle = {
    opacity: drop.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-70, 0] }) },
      { rotate: drop.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '-14deg'] }) },
    ],
  };
  const sparkleStyle = {
    opacity: drop.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
    transform: [{ scale: drop }],
  };

  return (
    <View style={styles.hatMascot} accessible accessibilityLabel="Your animal got a magician's hat">
      <Text style={styles.emoji}>{animal}</Text>
      <Animated.Text style={[styles.hat, hatStyle]}>🎩</Animated.Text>
      <Animated.Text style={[styles.hatSparkle, styles.hatSparkleLeft, sparkleStyle]}>✨</Animated.Text>
      <Animated.Text style={[styles.hatSparkle, styles.hatSparkleRight, sparkleStyle]}>✨</Animated.Text>
    </View>
  );
}

/** One goal's star, with what the goal is and how close the player got. */
function GoalStar({ goal, delay }: { goal: StarGoal; delay: number }) {
  return (
    <View
      style={styles.goal}
      accessible
      accessibilityLabel={`${goal.label}: ${goal.earned ? 'star earned' : `not yet, ${goal.progress}`}`}
    >
      <Star earned={goal.earned} delay={delay} />
      <Text style={styles.goalLabel} numberOfLines={1} adjustsFontSizeToFit>
        {goal.label}
      </Text>
      <Text style={[styles.goalProgress, goal.earned && styles.goalDone]} numberOfLines={1} adjustsFontSizeToFit>
        {goal.earned ? '✓ Done' : goal.progress}
      </Text>
    </View>
  );
}

/** Earned stars spring in; the rest stay faded. */
function Star({ earned, delay }: { earned: boolean; delay: number }) {
  const [scale] = useState(() => new Animated.Value(earned ? 0 : 1));

  useEffect(() => {
    if (!earned) return;
    const pop = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
    ]);
    pop.start();
    return () => pop.stop();
  }, [earned, delay, scale]);

  return (
    <Animated.Text style={[styles.star, !earned && styles.starEmpty, { transform: [{ scale }] }]}>⭐</Animated.Text>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 18,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 6,
    paddingHorizontal: 22,
    paddingVertical: 20,
    alignItems: 'center',
  },
  emoji: { fontSize: 52 },
  hatMascot: { marginTop: 18, alignItems: 'center', justifyContent: 'center' },
  hat: { position: 'absolute', top: -26, left: 6, fontSize: 34 },
  hatSparkle: { position: 'absolute', fontSize: 16 },
  hatSparkleLeft: { left: -18, top: 4 },
  hatSparkleRight: { right: -16, top: 26 },
  cheer: { fontSize: 24, fontWeight: '900', color: colors.ink, textAlign: 'center', marginTop: 2 },
  stars: { flexDirection: 'row', gap: 6, marginTop: 14, alignSelf: 'stretch' },
  goal: { flex: 1, alignItems: 'center' },
  goalLabel: { fontSize: 13, fontWeight: '900', color: colors.ink, marginTop: 2 },
  goalProgress: { fontSize: 12, fontWeight: '800', color: colors.muted, fontVariant: ['tabular-nums'] },
  goalDone: { color: colors.right },
  star: { fontSize: 36 },
  starEmpty: { opacity: 0.18 },
  score: { fontSize: 72, fontWeight: '900', lineHeight: 80 },
  scoreLabel: { fontSize: 17, fontWeight: '700', color: colors.muted },
  earlyTag: {
    marginTop: 6,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  earlyText: { fontSize: 13, fontWeight: '800', color: colors.muted },
  stats: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 2,
    borderTopColor: colors.line,
    alignSelf: 'stretch',
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statLabel: { fontSize: 12, fontWeight: '800', color: colors.muted, letterSpacing: 1, textTransform: 'uppercase' },
  statValue: { fontSize: 18, fontWeight: '900', color: colors.ink },
  buttons: { gap: 14 },
  secondary: { borderWidth: 2, borderColor: colors.line },
  buttonText: { color: '#fff', fontSize: 22, fontWeight: '900' },
});
