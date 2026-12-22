import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

interface Props {
  onPress: () => void;
  color: string;
  shade: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/** A big, toy-like button with a darker "lip" that squashes when pressed. */
export function ChunkyButton({ onPress, color, shade, children, style, disabled, accessibilityLabel }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: color, borderBottomColor: shade },
        style,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 22,
    borderBottomWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  // Lose 4px of lip and gain 4px of top margin, so the layout doesn't jump.
  pressed: {
    borderBottomWidth: 2,
    marginTop: 4,
  },
});
