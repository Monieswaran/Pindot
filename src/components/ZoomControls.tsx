import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '../theme';

// The two platforms map the zoom value differently, and the real magnification
// depends on the phone, so only "1x" is labelled with a number.
const [medium, far] = Platform.OS === 'ios' ? [0.15, 0.25] : [0.25, 0.4];

const presets = [
  { label: '1x', name: 'No zoom', value: 0 },
  { label: '+', name: 'Medium zoom', value: medium },
  { label: '++', name: 'More zoom', value: far },
];

type ZoomControlsProps = {
  zoom: number;
  onChange: (zoom: number) => void;
};

export function ZoomControls({ zoom, onChange }: ZoomControlsProps) {
  return (
    <View style={styles.bar}>
      {presets.map((preset) => {
        const selected = zoom === preset.value;
        return (
          <Pressable
            key={preset.label}
            onPress={() => onChange(preset.value)}
            accessibilityRole="button"
            accessibilityLabel={preset.name}
            accessibilityState={{ selected }}
            style={[styles.button, selected && styles.selected]}
          >
            <Text
              style={[styles.label, selected && styles.selectedLabel]}
              maxFontSizeMultiplier={1.3}
            >
              {preset.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
  },
  button: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  selected: { backgroundColor: colors.accent },
  label: { color: colors.text, fontSize: fontSize.body, fontWeight: '700' },
  selectedLabel: { color: colors.background },
});
