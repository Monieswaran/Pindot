import { CameraView, useCameraPermissions } from 'expo-camera';
import { type RefObject, useEffect, useRef, useState } from 'react';
import {
  AppState,
  type GestureResponderEvent,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fontSize, radius, spacing } from '../theme';
import { pinchZoom } from '../zoom';
import { ZoomControls } from './ZoomControls';

// Distance between the first two fingers, or null if there are not exactly two.
function fingerDistance(event: GestureResponderEvent): number | null {
  const [a, b, extra] = event.nativeEvent.touches;
  if (!a || !b || extra) return null;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

type CameraPreviewProps = {
  cameraRef: RefObject<CameraView | null>;
  onReadyChange: (ready: boolean) => void;
};

export function CameraPreview({ cameraRef, onReadyChange }: CameraPreviewProps) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(0);
  // Where the current pinch began. A ref, because changing it needs no redraw.
  const pinchStart = useRef<{ distance: number; zoom: number } | null>(null);

  function handlePinch(event: GestureResponderEvent) {
    const distance = fingerDistance(event);
    if (distance === null) {
      pinchStart.current = null;
    } else if (pinchStart.current === null) {
      pinchStart.current = { distance, zoom };
    } else {
      setZoom(pinchZoom(pinchStart.current.zoom, distance / pinchStart.current.distance));
    }
  }

  function endPinch() {
    pinchStart.current = null;
  }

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
    <View
      style={styles.camera}
      // Claim the touch only for two fingers, so button taps still work.
      onMoveShouldSetResponder={(event) => event.nativeEvent.touches.length === 2}
      onResponderMove={handlePinch}
      onResponderRelease={endPinch}
      onResponderTerminate={endPinch}
    >
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing="back"
        zoom={zoom}
        onCameraReady={() => onReadyChange(true)}
        onMountError={(event) => {
          onReadyChange(false);
          setError(event.message);
        }}
      />
      <ZoomControls zoom={zoom} onChange={setZoom} />
    </View>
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
