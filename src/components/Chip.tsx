import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '../theme';

type ChipProps = {
  label: string;
  tone: 'good' | 'warning' | 'error';
};

export function Chip({ label, tone }: ChipProps) {
  return (
    <View style={styles.chip}>
      <View style={[styles.dot, { backgroundColor: colors[tone] }]} />
      <Text style={styles.label} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
  },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  label: { color: colors.text, fontSize: fontSize.small },
});
