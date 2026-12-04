import type { CameraView } from 'expo-camera';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CameraPreview } from '../components/CameraPreview';
import { GpsChip, LocationDetails } from '../components/LocationStatus';
import { PhotoPreview } from '../components/PhotoPreview';
import { Shutter } from '../components/Shutter';
import { useLiveGps } from '../hooks/useLiveGps';
import { colors, fontSize, radius, spacing } from '../theme';

export function CameraScreen() {
  const [message, setMessage] = useState('');
  const { gps, requestPermission, retry } = useLiveGps();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const camera = useRef<CameraView>(null);
  const cameraReady = useRef(false);
  const capturing = useRef(false);

  async function takePhoto() {
    if (capturing.current) return;
    if (!camera.current || !cameraReady.current) {
      setMessage('The camera is not ready yet');
      return;
    }
    capturing.current = true;
    setMessage('');
    try {
      const photo = await camera.current.takePictureAsync();
      setPhotoUri(photo.uri);
    } catch (cause) {
      console.warn('Taking the photo failed', cause);
      setMessage('The photo could not be taken. Please try again.');
    } finally {
      capturing.current = false;
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <GpsChip gps={gps} />

      <View style={styles.preview}>
        <CameraPreview
          cameraRef={camera}
          onReadyChange={(ready) => {
            cameraReady.current = ready;
          }}
        />
      </View>

      <LocationDetails gps={gps} onRequestPermission={requestPermission} onRetry={retry} />

      <View style={styles.bottomBar}>
        <Text style={styles.secondary} accessibilityLiveRegion="polite">
          {message}
        </Text>
        <Shutter onPress={takePhoto} />
      </View>

      {/* An overlay, so the camera stays mounted and keeps its zoom. */}
      {photoUri && (
        <PhotoPreview
          uri={photoUri}
          onRetake={() => setPhotoUri(null)}
          onSaved={() => {
            setPhotoUri(null);
            setMessage('Photo saved to your gallery');
          }}
        />
      )}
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
