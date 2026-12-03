import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '../theme';

type ShutterProps = {
  onPress: () => void;
};

export function Shutter({ onPress }: ShutterProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Take photo"
      style={({ pressed }) => [styles.ring, pressed && styles.pressed]}
    >
      <View style={styles.circle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: 80,
    height: 80,
    borderRadius: radius.pill,
    borderWidth: 4,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  circle: { width: 62, height: 62, borderRadius: radius.pill, backgroundColor: colors.accent },
});
