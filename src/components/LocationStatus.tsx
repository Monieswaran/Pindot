import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { accuracyTone, formatAccuracy } from '../gps';
import type { LiveGps } from '../hooks/useLiveGps';
import { colors, fontSize, spacing } from '../theme';
import { Chip } from './Chip';

export function GpsChip({ gps }: { gps: LiveGps }) {
  switch (gps.status) {
    case 'checking':
    case 'acquiring':
      return <Chip label="Acquiring GPS" tone="warning" />;
    case 'ready':
      return (
        <Chip
          label={`GPS ready ${formatAccuracy(gps.coords.accuracy)}`}
          tone={accuracyTone(gps.coords.accuracy)}
        />
      );
    case 'noPermission':
      return (
        <Chip
          label={gps.denied ? 'Location permission denied' : 'Location not allowed yet'}
          tone={gps.denied ? 'error' : 'warning'}
        />
      );
    case 'unavailable':
      return <Chip label="Location unavailable" tone="error" />;
  }
}

type LocationDetailsProps = {
  gps: LiveGps;
  onRequestPermission: () => void;
  onRetry: () => void;
};

export function LocationDetails({ gps, onRequestPermission, onRetry }: LocationDetailsProps) {
  if (gps.status === 'ready') {
    const { latitude, longitude, accuracy } = gps.coords;
    return (
      <View>
        <Text style={styles.text} maxFontSizeMultiplier={1.3}>
          Lat {latitude.toFixed(6)}   Long {longitude.toFixed(6)}
        </Text>
        <Text style={styles.text} maxFontSizeMultiplier={1.3}>
          Accuracy {formatAccuracy(accuracy)}
        </Text>
      </View>
    );
  }

  if (gps.status === 'noPermission') {
    return (
      <Action
        message="Pindot uses your location to show where you are taking photos."
        label={gps.canAskAgain ? 'Allow location' : 'Open settings'}
        onPress={gps.canAskAgain ? onRequestPermission : () => Linking.openSettings()}
      />
    );
  }

  if (gps.status === 'unavailable') {
    return (
      <Action
        message="Check that location services are on."
        label="Try again"
        onPress={onRetry}
      />
    );
  }

  return (
    <Text style={styles.text} maxFontSizeMultiplier={1.3}>
      Waiting for your position…
    </Text>
  );
}

function Action(props: { message: string; label: string; onPress: () => void }) {
  return (
    <View style={styles.action}>
      <Text style={styles.text} maxFontSizeMultiplier={1.3}>
        {props.message}
      </Text>
      <Pressable accessibilityRole="button" onPress={props.onPress} style={styles.button}>
        <Text style={styles.buttonText} maxFontSizeMultiplier={1.3}>
          {props.label}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.textSecondary, fontSize: fontSize.body, textAlign: 'center' },
  action: { alignItems: 'center' },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.xl },
  buttonText: { color: colors.accent, fontSize: fontSize.large, fontWeight: '700' },
});
