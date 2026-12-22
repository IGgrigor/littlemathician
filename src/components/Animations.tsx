import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

/** Springs its children in when mounted. Give it a new `key` to replay. */
export function PopIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [scale] = useState(() => new Animated.Value(0.85));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();
  }, [scale, opacity]);

  return <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** "+10s" / "−5s" label that drifts down from the timer and fades out. */
export function FloatingBadge({ text, color }: { text: string; color: string }) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 900, useNativeDriver: true }).start();
  }, [progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [4, 28] });
  const opacity = progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] });

  return (
    <Animated.Text
      style={[styles.badge, { color, opacity, transform: [{ translateY }] }]}
    >
      {text}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: '100%',
    right: 0,
    fontSize: 24,
    fontWeight: '900',
  },
});
