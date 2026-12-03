import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '../components/Chip';
import { Shutter } from '../components/Shutter';
import { colors, fontSize, radius, spacing } from '../theme';

export function CameraScreen() {
  const [message, setMessage] = useState('');

  return (
    <SafeAreaView style={styles.screen}>
      <Chip label="GPS not started" tone="warning" />

      <View style={styles.preview}>
        <Text style={styles.title}>Pindot</Text>
        <Text style={styles.secondary}>Camera preview will appear here</Text>
      </View>

      <View>
        <Text style={styles.secondary}>Lat —   Long —</Text>
        <Text style={styles.secondary}>Accuracy —</Text>
      </View>

      <View style={styles.bottomBar}>
        <Text style={styles.secondary} accessibilityLiveRegion="polite">
          {message}
        </Text>
        <Shutter onPress={() => setMessage('Camera is not connected yet')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  preview: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.preview,
    borderRadius: radius.sheet,
  },
  title: { color: colors.accent, fontSize: fontSize.title, fontWeight: '700' },
  secondary: { color: colors.textSecondary, fontSize: fontSize.body, textAlign: 'center' },
  bottomBar: { alignItems: 'center', gap: spacing.md },
});
