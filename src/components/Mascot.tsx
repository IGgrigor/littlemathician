import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

const REACTION_MS = 900;

export interface Reaction {
  id: number;
  face: string;
  move: 'hop' | 'wobble';
}

interface Props {
  /** The level's animal: 🐣 🦊 🦉 */
  animal: string;
  /** Face shown while nothing else is going on, e.g. 😎 during a shield. */
  face: string | null;
  /** A quick reaction to an answer. Give it a new `id` each time. */
  reaction: Reaction | null;
  onReactionDone: () => void;
  ringColor: string;
}

/**
 * The level's animal, next to the question. It hops on right answers,
 * wobbles on wrong ones, and wears a little face badge for its mood.
 */
export function Mascot({ animal, face, reaction, onReactionDone, ringColor }: Props) {
  const [hop] = useState(() => new Animated.Value(0));
  const [tilt] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!reaction) return;
    const move =
      reaction.move === 'hop'
        ? Animated.sequence([
            Animated.timing(hop, { toValue: -14, duration: 120, useNativeDriver: true }),
            Animated.spring(hop, { toValue: 0, friction: 3, tension: 180, useNativeDriver: true }),
          ])
        : Animated.sequence(
            [-1, 1, -0.6, 0.6, 0].map((toValue) =>
              Animated.timing(tilt, { toValue, duration: 70, useNativeDriver: true }),
            ),
          );
    const all = Animated.parallel([move, Animated.delay(REACTION_MS)]);
    all.start(({ finished }) => finished && onReactionDone());
    return () => all.stop();
  }, [reaction, hop, tilt, onReactionDone]);

  const rotate = tilt.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] });
  const shownFace = reaction?.face ?? face;

  return (
    <Animated.View
      style={[styles.wrap, { transform: [{ translateY: hop }, { rotate }] }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <View style={[styles.circle, { borderColor: ringColor }]}>
        <Text style={styles.animal}>{animal}</Text>
      </View>
      {shownFace && (
        <View style={styles.faceBadge}>
          <Text style={styles.face}>{shownFace}</Text>
        </View>
      )}
    </Animated.View>
  );
}

const SIZE = 64;

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.card,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  animal: { fontSize: 38 },
  faceBadge: {
    position: 'absolute',
    right: -6,
    bottom: -4,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  face: { fontSize: 17 },
});
