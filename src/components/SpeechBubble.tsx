import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

const HOLD_MS = 1700;

export interface Bubble {
  id: number;
  emoji: string;
  text: string;
  color?: string;
}

/**
 * What the mascot says: pops in to the right of it (above the question),
 * hangs around, then fades. Used for taunts and for "Shield on!". It never
 * takes touches (pointerEvents="none"), so it can't block answers. Give it a
 * new `key` for each message.
 */
export function SpeechBubble({ bubble, onDone }: { bubble: Bubble; onDone: () => void }) {
  const [scale] = useState(() => new Animated.Value(0.5));
  const [opacity] = useState(() => new Animated.Value(0));
  const background = bubble.color ?? colors.ink;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      ]),
      Animated.delay(HOLD_MS),
      Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => finished && onDone());
    return () => animation.stop();
  }, [scale, opacity, onDone]);

  return (
    <View style={styles.anchor} pointerEvents="none">
      <Animated.View
        style={[styles.bubble, { backgroundColor: background, opacity, transform: [{ scale }, { rotate: '-1deg' }] }]}
        accessibilityLiveRegion="polite"
        accessibilityLabel={bubble.text}
      >
        <Text style={styles.emoji}>{bubble.emoji}</Text>
        <Text style={styles.text}>{bubble.text}</Text>
        <View style={[styles.tail, { backgroundColor: background }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Fills the space next to the mascot, above the card, never over it.
  anchor: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingLeft: 10,
  },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '100%',
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  emoji: { fontSize: 26 },
  text: { flexShrink: 1, color: '#fff', fontSize: 17, fontWeight: '900' },
  // Little triangle pointing left, at the mascot.
  tail: {
    position: 'absolute',
    left: -6,
    top: '50%',
    marginTop: -8,
    width: 16,
    height: 16,
    transform: [{ rotate: '45deg' }],
    borderRadius: 3,
    zIndex: -1,
  },
});
