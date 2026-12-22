import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { FloatingBadge, PopIn } from '../components/Animations';
import { ChunkyButton } from '../components/ChunkyButton';
import { Mascot, type Reaction } from '../components/Mascot';
import { SpeechBubble, type Bubble } from '../components/SpeechBubble';
import {
  BONUS_SECONDS,
  GOLDEN_AFTER,
  GOLDEN_CHANCE,
  GOLDEN_POINTS,
  LEVELS,
  MAX_SECONDS,
  PENALTY_SECONDS,
  SHIELD_SECONDS,
  SHIELD_STREAK,
  START_SECONDS,
  isLevel,
  starGoals,
  type Level,
} from '../game/levels';
import { SIGN_NAMES, generateQuestion, type Choice, type Kind, type Question } from '../game/questions';
import { setSoundOn, useSoundOn } from '../game/settings';
import { useGameSounds } from '../game/sounds';
import { recordGame, type Tally } from '../game/stats';
import { loadBestScores, recordScore } from '../game/storage';
import { TAUNT_EVERY, pickTaunt, type Taunt } from '../game/taunts';
import { answerColors, colors } from '../theme';

const LOW_TIME_MS = 10_000;
const NEXT_DELAY_RIGHT_MS = 400;
const NEXT_DELAY_WRONG_MS = 1000; // long enough to see the right answer
const TIME_UP_SCREEN_MS = 1300;

const MAX_MS = MAX_SECONDS * 1000;
const SHIELD_MS = SHIELD_SECONDS * 1000;

const noop = () => {};
// Only called from event handlers; wrapped so the React Compiler lint doesn't
// mistake the answer handler for render code.
const now = () => Date.now();
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Feedback {
  picked: Choice;
  correct: boolean;
}

/** A question as asked in the game: some are golden (worth more points). */
type RoundQuestion = Question & { golden: boolean };

const STREAK_SHOWN_FROM = 2; // show 🔥 from 2 right in a row

export default function GameScreen() {
  const params = useLocalSearchParams<{ level?: string }>();
  const level: Level = isLevel(params.level) ? params.level : 'easy';
  const info = LEVELS[level];

  const [question, setQuestion] = useState<RoundQuestion>(() => ({ ...generateQuestion(level), golden: false }));
  const [score, setScore] = useState(0); // points: 1 per right answer, more for golden ones
  const [correct, setCorrect] = useState(0); // right answers
  const [streak, setStreak] = useState(0); // right answers in a row, for the 🔥 pill
  const [wrong, setWrong] = useState(0);
  const [remainingMs, setRemainingMs] = useState(START_SECONDS * 1000);
  const [paused, setPaused] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [badge, setBadge] = useState<{ id: number; text: string; color: string } | null>(null);
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [shieldMs, setShieldMs] = useState(0);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [pointsBadge, setPointsBadge] = useState<{ id: number; text: string } | null>(null);

  // The clock is an end timestamp: adding time just moves it, and the
  // countdown never drifts no matter how often we re-render.
  const endAt = useRef(0);
  const pausedLeft = useRef<number | null>(null);
  const finished = useRef(false);
  const nextTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const badgeId = useRef(0);
  const wrongInARow = useRef(0);
  const rightInARow = useRef(0);
  const bestStreak = useRef(0); // for the 🛡️ star
  const lastTaunt = useRef<Taunt | null>(null);
  const asked = useRef(1); // questions shown so far
  // For "My stats": what this game practiced, and how long it was played.
  const byKind = useRef<Partial<Record<Kind, Tally>>>({});
  const magicRight = useRef(0);
  const shieldsEarned = useRef(0);
  const playedMs = useRef(0);
  const activeSince = useRef(0);
  // Shield works like the main clock: an end timestamp, frozen while paused.
  const shieldEndAt = useRef(0);
  const shieldPausedLeft = useRef(0);
  const sounds = useGameSounds();
  const soundOn = useSoundOn();

  const toggleSound = () => {
    if (soundOn) sounds.stopAll();
    setSoundOn(!soundOn); // same saved setting as the home-screen button
    Haptics.selectionAsync().catch(noop);
  };
  const clearBubble = useCallback(() => setBubble(null), []);
  const clearReaction = useCallback(() => setReaction(null), []);

  const [shake] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(1));
  const low = remainingMs <= LOW_TIME_MS;

  // ---- Clock ----
  // Start the clock on mount (must stay above the ticking effect).
  useEffect(() => {
    endAt.current = Date.now() + START_SECONDS * 1000;
    activeSince.current = Date.now();
  }, []);

  useEffect(() => {
    if (paused || timeUp) return;
    const id = setInterval(() => {
      const t = Date.now();
      setRemainingMs(Math.max(0, endAt.current - t));
      setShieldMs(Math.max(0, shieldEndAt.current - t));
    }, 100);
    return () => clearInterval(id);
  }, [paused, timeUp]);

  // ---- Game over ----
  // The best score from before this game, so "New record!" still works even
  // though records are saved as you go (after every right answer).
  const startBest = useRef<number | null>(null);
  useEffect(() => {
    loadBestScores().then((scores) => {
      startBest.current = scores[level];
    });
  }, [level]);

  const showResults = useCallback(
    async (endedEarly: boolean) => {
      // Add this game to "My stats" (paused time doesn't count).
      if (pausedLeft.current === null) playedMs.current += Date.now() - activeSince.current;
      const goals = starGoals(level, { points: score, correct, wrong, bestStreak: bestStreak.current });
      recordGame({
        level,
        points: score,
        right: correct,
        wrong,
        stars: goals.filter((g) => g.earned).length,
        magic: magicRight.current,
        shields: shieldsEarned.current,
        playMs: playedMs.current,
        bestStreak: bestStreak.current,
        byKind: byKind.current,
      });

      const { best, isNewBest } = await recordScore(level, score); // make sure it's stored
      const before = startBest.current;
      const isNew = before === null ? isNewBest : score > before;
      router.replace({
        pathname: '/results',
        params: {
          level,
          score,
          correct,
          wrong,
          streak: bestStreak.current,
          best,
          isNew: isNew ? 1 : 0,
          early: endedEarly ? 1 : 0,
        },
      });
    },
    [level, score, correct, wrong],
  );

  // Time's up.
  useEffect(() => {
    if (remainingMs > 0 || finished.current) return;
    finished.current = true;
    if (nextTimer.current) clearTimeout(nextTimer.current);
    setTimeUp(true);
    sounds.playTimeUp(); // ~1.1s, finishes before we leave this screen
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(noop);
    wait(TIME_UP_SCREEN_MS).then(() => showResults(false));
  }, [remainingMs, sounds, showResults]);

  // "End game" from the pause menu: the score still counts.
  const endGame = () => {
    if (finished.current) return;
    if (score === 0 && wrong === 0) {
      router.back(); // nothing answered yet, nothing to show
      return;
    }
    finished.current = true;
    if (nextTimer.current) clearTimeout(nextTimer.current);
    sounds.stopAll();
    showResults(true);
  };

  // ---- Pause / resume ----
  const pause = useCallback(() => {
    if (finished.current || pausedLeft.current !== null) return;
    const t = Date.now();
    pausedLeft.current = Math.max(0, endAt.current - t);
    playedMs.current += t - activeSince.current;
    shieldPausedLeft.current = Math.max(0, shieldEndAt.current - t);
    setRemainingMs(pausedLeft.current);
    setShieldMs(shieldPausedLeft.current);
    setPaused(true);
  }, []);

  const resume = useCallback(() => {
    if (pausedLeft.current === null) return;
    const t = Date.now();
    endAt.current = t + pausedLeft.current;
    activeSince.current = t;
    shieldEndAt.current = t + shieldPausedLeft.current;
    pausedLeft.current = null;
    setPaused(false);
  }, []);

  // Pause automatically when the app goes to the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') pause();
    });
    return () => sub.remove();
  }, [pause]);

  // Android back button toggles the pause menu instead of leaving the game.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pausedLeft.current !== null) resume();
      else pause();
      return true;
    });
    return () => sub.remove();
  }, [pause, resume]);

  useEffect(() => () => {
    if (nextTimer.current) clearTimeout(nextTimer.current);
  }, []);

  // Pulse the timer when time is running low.
  useEffect(() => {
    if (!low || paused || timeUp) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.12, duration: 300, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [low, paused, timeUp, pulse]);

  // ---- Answering ----
  const runShake = () => {
    shake.setValue(0);
    Animated.sequence(
      [12, -12, 8, -8, 0].map((toValue) =>
        Animated.timing(shake, { toValue, duration: 50, useNativeDriver: true }),
      ),
    ).start();
  };

  const onAnswer = (choice: Choice) => {
    if (feedback || paused || finished.current) return;
    const isRight = choice === question.answer;
    setFeedback({ picked: choice, correct: isRight });
    const tally = byKind.current[question.kind] ?? { right: 0, wrong: 0 };
    byKind.current[question.kind] = isRight
      ? { ...tally, right: tally.right + 1 }
      : { ...tally, wrong: tally.wrong + 1 };
    if (isRight && question.golden) magicRight.current += 1;

    // Move the clock, never past the cap. Bonuses near the cap only top it up.
    // While a shield is up, wrong answers cost nothing.
    const t = now();
    const shielded = shieldEndAt.current > t;
    const leftBefore = Math.max(0, endAt.current - t);
    const deltaMs = isRight ? BONUS_SECONDS * 1000 : shielded ? 0 : -PENALTY_SECONDS * 1000;
    const leftAfter = Math.min(MAX_MS, Math.max(0, leftBefore + deltaMs));
    endAt.current = t + leftAfter;
    setRemainingMs(leftAfter); // show it now, not on the next tick

    const id = ++badgeId.current;
    const gainedSeconds = Math.round((leftAfter - leftBefore) / 1000);
    if (isRight) {
      setBadge({ id, text: gainedSeconds > 0 ? `+${gainedSeconds}s` : 'MAX', color: colors.right });
    } else if (shielded) {
      setBadge({ id, text: '🛡️ Safe!', color: colors.shield });
    } else {
      setBadge({ id, text: `−${PENALTY_SECONDS}s`, color: colors.wrong });
    }

    if (isRight) {
      wrongInARow.current = 0;
      rightInARow.current += 1;
      const inARow = rightInARow.current;
      bestStreak.current = Math.max(bestStreak.current, inARow);
      setStreak(inARow);
      setBubble(null); // a right answer pops any taunt
      const points = question.golden ? GOLDEN_POINTS : 1;
      setScore(score + points);
      setCorrect((c) => c + 1);
      if (question.golden) setPointsBadge({ id, text: `+${points} ✨` });
      // Save records as you go, so one is never lost if the app is closed mid-game.
      recordScore(level, score + points).catch(noop);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(noop);
      setReaction({ id, face: question.golden ? '🤩' : inARow >= 3 ? '😆' : '😄', move: 'hop' });

      // Every 5th right answer in a row: (re)start a full shield. It doesn't stack.
      if (rightInARow.current % SHIELD_STREAK === 0) {
        shieldEndAt.current = t + SHIELD_MS;
        shieldsEarned.current += 1;
        setShieldMs(SHIELD_MS);
        setBubble({ id, emoji: '🪄', text: `Magic shield! No time lost for ${SHIELD_SECONDS}s`, color: colors.shield });
        sounds.playShield();
      } else if (question.golden) {
        sounds.playGolden();
      } else {
        sounds.playRight(inARow); // climbs a little with each one in a row
      }
    } else {
      rightInARow.current = 0; // the streak breaks, but a running shield keeps going
      setStreak(0);
      wrongInARow.current += 1;
      setWrong((w) => w + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(noop);
      runShake();

      // Every 3rd wrong answer in a row: a cheeky message and the sad trombone.
      if (wrongInARow.current % TAUNT_EVERY === 0) {
        const next = pickTaunt(level, lastTaunt.current);
        lastTaunt.current = next;
        setBubble({ ...next, id });
        sounds.playTrombone();
        setReaction({ id, face: '🙈', move: 'wobble' });
      } else {
        sounds.playWrong();
        setReaction({ id, face: '😬', move: 'wobble' });
      }
    }

    nextTimer.current = setTimeout(
      () => {
        // Now and then a golden question: never early on, never two in a row.
        asked.current += 1;
        const golden = asked.current > GOLDEN_AFTER && !question.golden && Math.random() < GOLDEN_CHANCE;
        setQuestion({ ...generateQuestion(level, question), golden });
        setFeedback(null);
      },
      isRight ? NEXT_DELAY_RIGHT_MS : NEXT_DELAY_WRONG_MS,
    );
  };

  const choiceStyle = (choice: Choice, index: number) => {
    if (feedback) {
      if (choice === question.answer) return { color: colors.right, shade: colors.rightShade, mark: '✓', dim: false };
      if (choice === feedback.picked) return { color: colors.wrong, shade: colors.wrongShade, mark: '✗', dim: false };
      return { ...answerColors[index], mark: '', dim: true };
    }
    return { ...answerColors[index], mark: '', dim: false };
  };

  const seconds = Math.ceil(remainingMs / 1000);
  const barFraction = Math.min(1, remainingMs / MAX_MS); // full bar = at the cap
  const shieldOn = shieldMs > 0;
  const barColor = low ? colors.wrong : shieldOn ? colors.shield : info.color;
  const goldenNow = question.golden && !paused;
  // The mascot's mood between answers.
  const mascotFace = shieldOn ? '😎' : goldenNow && !feedback ? '🤩' : low ? '😰' : null;
  const mascotRing = goldenNow ? colors.gold : shieldOn ? colors.shield : info.color;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* Top bar: pause · score · time */}
        <View style={styles.topBar}>
          <Pressable onPress={pause} style={styles.pauseButton} hitSlop={12} accessibilityLabel="Pause">
            <View style={styles.pauseBar} />
            <View style={styles.pauseBar} />
          </Pressable>

          <View>
            <View style={styles.pill}>
              <Text style={styles.pillText} accessibilityLabel={`${score} points`}>
                🎯 {score}
              </Text>
            </View>
            {pointsBadge && <FloatingBadge key={pointsBadge.id} text={pointsBadge.text} color={colors.goldShade} />}
          </View>

          <View>
            <Animated.View style={[styles.pill, low && styles.pillLow, { transform: [{ scale: pulse }] }]}>
              <Text style={[styles.pillText, low && styles.pillTextLow]} accessibilityLabel={`${seconds} seconds left`}>
                ⏱ {seconds}s
              </Text>
            </Animated.View>
            {badge && <FloatingBadge key={badge.id} text={badge.text} color={badge.color} />}
          </View>
        </View>

        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              { width: `${barFraction * 100}%`, backgroundColor: barColor },
            ]}
          />
        </View>

        {/* Status line: the level (or the shield countdown while it's up), and the 🔥 streak. */}
        <View style={styles.statusRow}>
          {shieldOn ? (
            <View style={styles.shieldPill}>
              <Text style={styles.shieldText}>🛡️ Shield {Math.ceil(shieldMs / 1000)}s · no time lost</Text>
            </View>
          ) : (
            <Text style={[styles.levelTag, { color: info.shade }]}>{info.name}</Text>
          )}
          {streak >= STREAK_SHOWN_FROM && (
            <PopIn key={streak} style={styles.streakPill}>
              <Text style={styles.streakText} accessibilityLabel={`${streak} right in a row`}>
                🔥 {streak}
              </Text>
            </PopIn>
          )}
        </View>

        {/* Question, with the mascot (and whatever it's saying) above it */}
        <View style={styles.questionArea}>
          <View style={styles.mascotRow}>
            <Mascot
              animal={info.emoji}
              face={mascotFace}
              reaction={reaction}
              onReactionDone={clearReaction}
              ringColor={mascotRing}
            />
            {bubble && <SpeechBubble key={bubble.id} bubble={bubble} onDone={clearBubble} />}
          </View>
          <Animated.View style={{ transform: [{ translateX: shake }] }}>
            <PopIn key={question.id} style={[styles.questionCard, goldenNow && styles.goldenCard]}>
              {goldenNow && (
                <View style={styles.goldenTag}>
                  <Text style={styles.goldenTagText}>✨ MAGIC QUESTION · {GOLDEN_POINTS} points ✨</Text>
                </View>
              )}
              <Text style={styles.questionText} numberOfLines={1} adjustsFontSizeToFit>
                {paused ? ' ' : question.text}
              </Text>
            </PopIn>
          </Animated.View>
        </View>

        {/* Answers: 2 × 2 grid */}
        <View style={styles.grid}>
          {[0, 1].map((row) => (
            <View key={row} style={styles.row}>
              {question.choices.slice(row * 2, row * 2 + 2).map((choice, i) => {
                const index = row * 2 + i;
                const s = choiceStyle(choice, index);
                return (
                  <ChunkyButton
                    key={`${question.id}-${index}`}
                    color={s.color}
                    shade={s.shade}
                    onPress={() => onAnswer(choice)}
                    disabled={!!feedback || paused || timeUp}
                    style={[styles.answer, s.dim && styles.dim]}
                    accessibilityLabel={`Answer ${typeof choice === 'number' ? choice : SIGN_NAMES[choice]}`}
                  >
                    <Text
                      style={[styles.answerText, typeof choice !== 'number' && styles.signText]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {paused ? '?' : choice}
                      {s.mark ? ` ${s.mark}` : ''}
                    </Text>
                  </ChunkyButton>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {paused && (
        <View style={styles.overlay}>
          <PopIn style={styles.overlayCard}>
            <Text style={styles.overlayTitle}>Paused</Text>
            <Text style={styles.overlaySub}>
              🎯 {score} · ⏱ {seconds}s left
            </Text>
            <ChunkyButton color={colors.right} shade={colors.rightShade} onPress={resume} style={styles.overlayButton}>
              <Text style={styles.overlayButtonText}>Keep playing</Text>
            </ChunkyButton>
            <ChunkyButton
              color={soundOn ? '#FFFFFF' : colors.line}
              shade={soundOn ? colors.line : '#E2CFA8'}
              onPress={toggleSound}
              style={[styles.overlayButton, styles.quitButton]}
              accessibilityLabel={soundOn ? 'Sound is on. Tap to mute' : 'Sound is off. Tap to turn on'}
            >
              <Text style={[styles.overlayButtonText, { color: colors.ink }]}>
                {soundOn ? '🔊  Sound: on' : '🔇  Sound: off'}
              </Text>
            </ChunkyButton>
            <ChunkyButton color="#FFFFFF" shade={colors.line} onPress={endGame} style={[styles.overlayButton, styles.quitButton]}>
              <Text style={[styles.overlayButtonText, { color: colors.ink }]}>End game</Text>
            </ChunkyButton>
          </PopIn>
        </View>
      )}

      {timeUp && (
        <View style={styles.overlay}>
          <PopIn style={styles.overlayCard}>
            <Text style={styles.timeUpEmoji}>⏰</Text>
            <Text style={styles.overlayTitle}>Time&apos;s up!</Text>
          </PopIn>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: {
    flex: 1,
    padding: 20,
    gap: 14,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 },
  pauseButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pauseBar: { width: 6, height: 18, borderRadius: 3, backgroundColor: colors.ink },
  pill: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.line,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  pillLow: { backgroundColor: colors.wrong, borderColor: colors.wrongShade },
  pillText: { fontSize: 22, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  pillTextLow: { color: '#fff' },
  track: { height: 14, borderRadius: 7, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 7 },
  // Fixed height so swapping level tag <-> shield pill doesn't shift the layout.
  statusRow: { height: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  streakPill: {
    backgroundColor: colors.streak,
    borderRadius: 15,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  streakText: { color: '#fff', fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  levelTag: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  shieldPill: {
    backgroundColor: colors.shield,
    borderRadius: 15,
    paddingVertical: 4,
    paddingHorizontal: 14,
  },
  shieldText: { color: '#fff', fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  questionArea: { flex: 1, justifyContent: 'center' },
  // Fixed height so a 2-line speech bubble doesn't push the card down.
  mascotRow: { height: 72, flexDirection: 'row', alignItems: 'center', paddingLeft: 4, marginBottom: 6 },
  questionCard: {
    backgroundColor: colors.card,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 6,
    paddingVertical: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  goldenCard: { backgroundColor: colors.goldBg, borderColor: colors.gold },
  goldenTag: {
    position: 'absolute',
    top: 10,
    backgroundColor: colors.gold,
    borderRadius: 10,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  goldenTagText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  questionText: { fontSize: 56, fontWeight: '900', color: colors.ink, letterSpacing: 1 },
  grid: { gap: 14 },
  row: { flexDirection: 'row', gap: 14 },
  answer: { flex: 1, minHeight: 96 },
  answerText: { color: '#fff', fontSize: 36, fontWeight: '900' },
  signText: { fontSize: 48 }, // + − × ÷ are thin at number size
  dim: { opacity: 0.35 },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(45, 42, 74, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 10,
  },
  overlayCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: 28,
    padding: 24,
    gap: 12,
    alignItems: 'center',
  },
  overlayTitle: { fontSize: 36, fontWeight: '900', color: colors.ink },
  overlaySub: { fontSize: 18, fontWeight: '700', color: colors.muted, marginBottom: 8 },
  overlayButton: { alignSelf: 'stretch' },
  quitButton: { borderWidth: 2, borderColor: colors.line },
  overlayButtonText: { color: '#fff', fontSize: 22, fontWeight: '900' },
  timeUpEmoji: { fontSize: 64 },
});
