import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '../theme';

export function CameraPreview() {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [error, setError] = useState('');

  // The user may change the permission in Settings, so check again on return.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') getPermission();
    });
    return () => subscription.remove();
  }, [getPermission]);

  // Still checking the permission
  if (!permission) {
    return null;
  }

  if (!permission.granted) {
    // Once canAskAgain is false the system popup no longer appears.
    const { canAskAgain } = permission;
    return (
      <View style={styles.message}>
        <Text style={styles.text}>Pindot needs your camera to take photos.</Text>
        <Pressable
          accessibilityRole="button"
          onPress={canAskAgain ? requestPermission : () => Linking.openSettings()}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>{canAskAgain ? 'Allow camera' : 'Open settings'}</Text>
        </Pressable>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.message}>
        <Text style={styles.text}>The camera could not start. {error}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setError('')}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <CameraView
      style={styles.camera}
      facing="back"
      onMountError={(event) => setError(event.message)}
    />
  );
}

const styles = StyleSheet.create({
  camera: { flex: 1, alignSelf: 'stretch' },
  message: { alignItems: 'center', gap: spacing.lg, padding: spacing.xl },
  text: { color: colors.text, fontSize: fontSize.large, textAlign: 'center' },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.accent,
    borderRadius: radius.button,
  },
  pressed: { opacity: 0.6 },
  // Dark text: white on the orange is too low in contrast to read comfortably.
  buttonText: { color: colors.background, fontSize: fontSize.large, fontWeight: '700' },
});
