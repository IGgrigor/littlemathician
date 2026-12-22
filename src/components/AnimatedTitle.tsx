import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { isLoaded } from 'expo-font';
import Svg, { Path } from 'react-native-svg';

import { answerColors, colors } from '../theme';

const LINES = ['Little', 'Mathician'];
const LETTERS = LINES.flatMap((word, line) => [...word].map((ch) => ({ ch, line })));
const COUNT = LETTERS.length;
const SYMBOLS = ['+', '−', '×', '÷'];
const SYMBOL_TILT = [-8, 8, -8, 8];

// Letter colors: the answer-button colors, with a darker "lip" like the buttons.
const PALETTE = [...answerColors, { color: '#22A06B', shade: '#17784F' }];

const LETTER_MS = 115; // how long the wand takes per letter
const WAVE_EVERY_MS = 4000;
const WAND_SIZE = 34;
const FONT = 'Fredoka_700Bold';
const SQUIGGLE_HEIGHT = 9;
const SQUIGGLE_BOX = SQUIGGLE_HEIGHT + 10; // room for the stroke
const SQUIGGLE_HUMPS = 7;

// Play the full intro once per app launch, not every time we come back home.
let introPlayed = false;

interface Geometry {
  /** Sparkle spots: just above the right edge of each letter. */
  sparkles: { x: number; y: number }[];
  /** Wand tip position for progress 0…COUNT (with a jump between the two lines). */
  input: number[];
  x: number[];
  y: number[];
  /** Where the squiggle goes, under the last line. */
  underline: { x: number; y: number; width: number };
}

/** A wavy line, as an SVG path, `width` wide and centered in SQUIGGLE_BOX tall. */
function squigglePath(width: number): string {
  const mid = SQUIGGLE_BOX / 2;
  const amp = SQUIGGLE_HEIGHT; // control-point offset; the curve itself swings half this
  const step = (width - 4) / SQUIGGLE_HUMPS;
  let d = `M 2 ${mid}`;
  for (let k = 0; k < SQUIGGLE_HUMPS; k++) {
    const x0 = 2 + k * step;
    d += ` Q ${x0 + step / 2} ${k % 2 ? mid + amp : mid - amp} ${x0 + step} ${mid}`;
  }
  return d;
}

/**
 * "Little Mathician", written by a magic wand 🪄 letter by letter, leaving
 * sparkles. Then a dotted sparkle line under it, the wand flies off, and the
 * + − × ÷ tiles appear with a "poof". After that the letters do a little wave
 * now and then. Tap it to write it again. Respects "Reduce motion".
 */
export function AnimatedTitle() {
  // Start finished if the intro already played this launch (no blank frame).
  const [progress] = useState(() => new Animated.Value(introPlayed ? COUNT : 0)); // letters written
  const [wand] = useState(() => new Animated.Value(0)); // 0 hidden, 1 shown
  const [wandExit] = useState(() => new Animated.Value(0));
  const [underline] = useState(() => new Animated.Value(introPlayed ? 1 : 0)); // squiggle drawn
  const [tiles] = useState(() => SYMBOLS.map(() => new Animated.Value(introPlayed ? 1 : 0)));
  const [waves] = useState(() => LETTERS.map(() => new Animated.Value(0)));

  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const lineLayouts = useRef<(LayoutRectangle | null)[]>(LINES.map(() => null));
  const letterLayouts = useRef<(LayoutRectangle | null)[]>(LETTERS.map(() => null));
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const waveLoop = useRef<Animated.CompositeAnimation | null>(null);
  const started = useRef(false);

  // ---- Measure where each letter ends up, so the wand can follow them ----
  const measure = () => {
    const lines = lineLayouts.current;
    const letters = letterLayouts.current;
    if (lines.some((l) => !l) || letters.some((l) => !l)) return;
    const at = (i: number) => {
      const line = lines[LETTERS[i].line]!;
      const box = letters[i]!;
      return {
        left: line.x + box.x,
        right: line.x + box.x + box.width,
        y: line.y + box.y + box.height * 0.45,
        top: line.y + box.y + box.height * 0.12,
      };
    };
    const input = [0];
    const x = [at(0).left];
    const y = [at(0).y];
    LETTERS.forEach((letter, i) => {
      if (i > 0 && letter.line !== LETTERS[i - 1].line) {
        // Jump to the start of the next line instead of drawing across.
        input.push(i + 0.001);
        x.push(at(i).left);
        y.push(at(i).y);
      }
      input.push(i + 1);
      x.push(at(i).right);
      y.push(at(i).y);
    });
    const last = lines[lines.length - 1]!;
    setGeometry({
      sparkles: LETTERS.map((_, i) => ({ x: at(i).right - 6, y: at(i).top })),
      input,
      x,
      y,
      underline: { x: last.x + 6, y: last.y + last.height - 2, width: last.width - 12 },
    });
  };

  const onLineLayout = (index: number) => (e: LayoutChangeEvent) => {
    lineLayouts.current[index] = e.nativeEvent.layout;
    measure();
  };
  const onLetterLayout = (index: number) => (e: LayoutChangeEvent) => {
    letterLayouts.current[index] = e.nativeEvent.layout;
    measure();
  };

  // ---- Animations ----
  const startWave = useCallback(() => {
    waveLoop.current?.stop();
    const wave = Animated.stagger(
      55,
      waves.map((v) =>
        Animated.sequence([
          Animated.timing(v, { toValue: -9, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(v, { toValue: 0, friction: 4, tension: 140, useNativeDriver: true }),
        ]),
      ),
    );
    waveLoop.current = Animated.loop(Animated.sequence([Animated.delay(WAVE_EVERY_MS), wave]));
    waveLoop.current.start();
  }, [waves]);

  const showFinished = useCallback(() => {
    progress.setValue(COUNT);
    wand.setValue(0);
    underline.setValue(1);
    tiles.forEach((t) => t.setValue(1));
  }, [progress, wand, underline, tiles]);

  const play = useCallback(() => {
    running.current?.stop();
    waveLoop.current?.stop();
    waves.forEach((v) => v.setValue(0));
    progress.setValue(0);
    wand.setValue(1);
    wandExit.setValue(0);
    underline.setValue(0);
    tiles.forEach((t) => t.setValue(0));

    const animation = Animated.sequence([
      Animated.timing(progress, {
        toValue: COUNT,
        duration: COUNT * LETTER_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      Animated.timing(underline, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(wandExit, { toValue: 1, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.stagger(
        90,
        tiles.map((t) => Animated.spring(t, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true })),
      ),
    ]);
    running.current = animation;
    animation.start(({ finished }) => {
      running.current = null;
      if (finished) {
        introPlayed = true;
        startWave();
      }
    });
  }, [progress, wand, wandExit, underline, tiles, waves, startWave]);

  // Start once the letters have been measured.
  useEffect(() => {
    if (!geometry || started.current) return;
    started.current = true;
    if (introPlayed) {
      showFinished();
      startWave();
      return;
    }
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce) showFinished();
        else play();
      });
  }, [geometry, play, showFinished, startWave]);

  useEffect(
    () => () => {
      running.current?.stop();
      waveLoop.current?.stop();
    },
    [],
  );

  const replay = () => {
    if (running.current || !geometry) return; // already writing
    Haptics.selectionAsync().catch(() => {});
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => !reduce && play());
  };

  // ---- Render ----
  const fontFamily = isLoaded(FONT) ? FONT : undefined; // system font if Fredoka failed to load
  // While writing, the wand follows the letters. Then it drops under the
  // last word and draws the squiggle from right to left.
  let wandX: Animated.AnimatedAddition | number = 0;
  let wandY: Animated.AnimatedAddition | number = 0;
  if (geometry) {
    const endX = geometry.x[geometry.x.length - 1];
    const endY = geometry.y[geometry.y.length - 1];
    const u = geometry.underline;
    wandX = Animated.add(
      progress.interpolate({ inputRange: geometry.input, outputRange: geometry.x }),
      underline.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, u.x + u.width - endX, u.x - endX] }),
    );
    wandY = Animated.add(
      progress.interpolate({ inputRange: geometry.input, outputRange: geometry.y }),
      underline.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, u.y + SQUIGGLE_BOX / 2 - endY, u.y + SQUIGGLE_BOX / 2 - endY] }),
    );
  }
  // A little back-and-forth wiggle while writing each letter.
  const wiggle = progress.interpolate({
    inputRange: Array.from({ length: COUNT * 2 + 1 }, (_, i) => i / 2),
    outputRange: Array.from({ length: COUNT * 2 + 1 }, (_, i) => (i % 2 ? '-10deg' : '6deg')),
  });

  let index = 0;
  return (
    <Pressable
      onPress={replay}
      accessibilityRole="header"
      accessibilityLabel="Little Mathician"
      accessibilityHint="Tap to write it again"
    >
      <View style={styles.symbols} importantForAccessibility="no-hide-descendants">
        {SYMBOLS.map((s, i) => {
          const t = tiles[i];
          const rotate = t.interpolate({ inputRange: [0, 1], outputRange: [`${SYMBOL_TILT[i] - 90}deg`, `${SYMBOL_TILT[i]}deg`] });
          return (
            <View key={s} style={styles.tileSlot}>
              {/* "Poof": a puff ring bursts out and fades as the tile appears. */}
              <Animated.View
                style={[
                  styles.puff,
                  {
                    opacity: t.interpolate({ inputRange: [0, 0.15, 0.9], outputRange: [0, 0.9, 0], extrapolate: 'clamp' }),
                    transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.7], extrapolate: 'clamp' }) }],
                  },
                ]}
              />
              <Animated.View
                style={[
                  styles.symbol,
                  {
                    backgroundColor: answerColors[i].color,
                    opacity: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
                    transform: [{ scale: t }, { rotate }],
                  },
                ]}
              >
                <Animated.Text style={styles.symbolText}>{s}</Animated.Text>
              </Animated.View>
            </View>
          );
        })}
      </View>

      <View importantForAccessibility="no-hide-descendants">
        {LINES.map((word, line) => (
          <View key={word} style={styles.line} onLayout={onLineLayout(line)}>
            {[...word].map((ch) => {
              const i = index++;
              const color = PALETTE[i % PALETTE.length];
              const appear = progress.interpolate({ inputRange: [i, i + 0.4], outputRange: [0, 1], extrapolate: 'clamp' });
              const scale = progress.interpolate({
                inputRange: [i, i + 0.4, i + 0.8],
                outputRange: [0.2, 1.2, 1],
                extrapolate: 'clamp',
              });
              return (
                <Animated.View
                  key={i}
                  onLayout={onLetterLayout(i)}
                  style={{ opacity: appear, transform: [{ translateY: waves[i] }, { scale }] }}
                >
                  <Animated.Text
                    style={[
                      styles.letter,
                      { color: color.color, textShadowColor: color.shade, fontFamily },
                      !fontFamily && styles.letterFallback,
                    ]}
                  >
                    {ch}
                  </Animated.Text>
                </Animated.View>
              );
            })}
          </View>
        ))}

        {/* A sparkle pops out of each letter as the wand passes, and drifts up. */}
        {geometry &&
          geometry.sparkles.map((spot, i) => {
            const start = i + 0.15;
            const peak = Math.min(i + 0.5, COUNT - 0.05);
            const end = Math.min(i + 2.2, COUNT); // all gone when the writing is done
            return (
              <Animated.Text
                key={i}
                style={[
                  styles.sparkle,
                  i % 3 === 0 ? styles.sparkleEmoji : { color: PALETTE[(i + 2) % PALETTE.length].color },
                  {
                    left: spot.x,
                    top: spot.y,
                    opacity: progress.interpolate({ inputRange: [start, peak, end], outputRange: [0, 1, 0], extrapolate: 'clamp' }),
                    transform: [
                      { translateY: progress.interpolate({ inputRange: [start, end], outputRange: [0, -16], extrapolate: 'clamp' }) },
                      { scale: progress.interpolate({ inputRange: [start, peak], outputRange: [0.3, 1.1], extrapolate: 'clamp' }) },
                    ],
                  },
                ]}
              >
                {i % 3 === 0 ? '✨' : '✦'}
              </Animated.Text>
            );
          })}

        {/* Squiggle under "Mathician", revealed right to left behind the wand:
            the clipping window slides one way while the squiggle slides the other,
            so the line itself stays put. */}
        {geometry && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.underline,
              {
                left: geometry.underline.x,
                top: geometry.underline.y,
                width: geometry.underline.width,
                transform: [
                  {
                    translateX: underline.interpolate({
                      inputRange: [0, 0.12, 1],
                      outputRange: [geometry.underline.width, geometry.underline.width, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Animated.View
              style={{
                transform: [
                  {
                    translateX: underline.interpolate({
                      inputRange: [0, 0.12, 1],
                      outputRange: [-geometry.underline.width, -geometry.underline.width, 0],
                    }),
                  },
                ],
              }}
            >
              <Svg width={geometry.underline.width} height={SQUIGGLE_BOX}>
                {/* Dotted, so it reads as a trail of sparkles. */}
                <Path
                  d={squigglePath(geometry.underline.width)}
                  stroke={colors.gold}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeDasharray="0.1 9"
                  fill="none"
                />
              </Svg>
            </Animated.View>
          </Animated.View>
        )}

        {geometry && (
          <Animated.Text
            style={[
              styles.wand,
              {
                opacity: Animated.multiply(wand, wandExit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })),
                transform: [
                  // The 🪄 emoji's tip (the star end) is at its top-right corner. Mirrored,
                  // it's at the top-left, with the handle off to the right, away from
                  // the letters already written: put that corner on the letter.
                  { translateX: Animated.add(wandX, wandExit.interpolate({ inputRange: [0, 1], outputRange: [-4, 50] })) },
                  { translateY: Animated.add(wandY, wandExit.interpolate({ inputRange: [0, 1], outputRange: [-6, -70] })) },
                  { rotate: wiggle },
                  { scaleX: -1 },
                ],
              },
            ]}
          >
            🪄
          </Animated.Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  symbols: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 12 },
  tileSlot: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  puff: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: colors.gold,
  },
  symbol: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolText: { color: '#fff', fontSize: 28, fontWeight: '900', marginTop: -2 },
  line: { flexDirection: 'row', justifyContent: 'center', alignSelf: 'center' },
  letter: {
    fontSize: 54,
    lineHeight: 62,
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 0.01, // ~0 = a crisp "lip" under each letter, like the buttons
  },
  letterFallback: { fontWeight: '900' },
  underline: { position: 'absolute', height: SQUIGGLE_BOX, overflow: 'hidden' },
  wand: { position: 'absolute', left: 0, top: 0, fontSize: WAND_SIZE },
  sparkle: { position: 'absolute', fontSize: 16, fontWeight: '900' },
  sparkleEmoji: { fontSize: 14 },
});
