import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

import { answerColors, colors } from '../theme';

const PIECES = 48;
const PALETTE = [...answerColors.map((c) => c.color), colors.gold, colors.right, colors.wrong, colors.streak];

interface Piece {
  x: number; // 0–1 across the screen
  size: number;
  color: string;
  delay: number;
  duration: number;
  spins: number;
  sway: number;
  round: boolean;
  progress: Animated.Value;
}

// Random layout, made once per burst (outside render code).
function makePieces(): Piece[] {
  return Array.from({ length: PIECES }, (_, i) => ({
    x: Math.random(),
    size: 7 + Math.random() * 7,
    color: PALETTE[i % PALETTE.length],
    delay: Math.random() * 500,
    duration: 2200 + Math.random() * 1400,
    spins: (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 2),
    sway: 12 + Math.random() * 26,
    round: Math.random() < 0.3,
    progress: new Animated.Value(0),
  }));
}

/** A burst of falling confetti over the whole screen. It never takes touches. */
export function Confetti() {
  const { width, height } = useWindowDimensions();
  const [pieces] = useState(makePieces);

  useEffect(() => {
    const all = Animated.parallel(
      pieces.map((p) =>
        Animated.timing(p.progress, {
          toValue: 1,
          duration: p.duration,
          delay: p.delay,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    );
    all.start();
    return () => all.stop();
  }, [pieces]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((p, i) => {
        const translateY = p.progress.interpolate({ inputRange: [0, 1], outputRange: [-30, height + 30] });
        const translateX = p.progress.interpolate({
          inputRange: [0, 0.25, 0.5, 0.75, 1],
          outputRange: [0, p.sway, 0, -p.sway, 0],
        });
        const rotate = p.progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spins * 360}deg`] });
        return (
          <Animated.View
            key={i}
            style={[
              styles.piece,
              {
                left: p.x * width,
                width: p.size,
                height: p.round ? p.size : p.size * 0.5,
                borderRadius: p.round ? p.size / 2 : 2,
                backgroundColor: p.color,
                transform: [{ translateY }, { translateX }, { rotate }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0 },
});
