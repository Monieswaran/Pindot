import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CameraPreview } from '../components/CameraPreview';
import { GpsChip, LocationDetails } from '../components/LocationStatus';
import { Shutter } from '../components/Shutter';
import { useLiveGps } from '../hooks/useLiveGps';
import { colors, fontSize, radius, spacing } from '../theme';

export function CameraScreen() {
  const [message, setMessage] = useState('');
  const { gps, requestPermission, retry } = useLiveGps();

  return (
    <SafeAreaView style={styles.screen}>
      <GpsChip gps={gps} />

      <View style={styles.preview}>
        <CameraPreview />
      </View>

      <LocationDetails gps={gps} onRequestPermission={requestPermission} onRetry={retry} />

      <View style={styles.bottomBar}>
        <Text style={styles.secondary} accessibilityLiveRegion="polite">
          {message}
        </Text>
        <Shutter onPress={() => setMessage('Photo capture is coming next')} />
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
    backgroundColor: colors.preview,
    borderRadius: radius.sheet,
    overflow: 'hidden',
  },
  secondary: { color: colors.textSecondary, fontSize: fontSize.body, textAlign: 'center' },
  bottomBar: { alignItems: 'center', gap: spacing.md },
});
