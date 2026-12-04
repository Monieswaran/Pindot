import type { CameraView } from 'expo-camera';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CameraPreview } from '../components/CameraPreview';
import { GpsChip, LocationDetails } from '../components/LocationStatus';
import { PhotoPreview } from '../components/PhotoPreview';
import { Shutter } from '../components/Shutter';
import { addressFor, type Point } from '../geocoding';
import { isCurrent, stampLines } from '../gps';
import { useAddress } from '../hooks/useAddress';
import { useLiveGps } from '../hooks/useLiveGps';
import { deleteTempPhoto, stampPhoto } from '../photoStamp';
import { colors, fontSize, radius, spacing } from '../theme';

export function CameraScreen() {
  const [message, setMessage] = useState('');
  const { gps, requestPermission, retry } = useLiveGps();
  const lookup = useAddress(gps.status === 'ready' && !gps.stale ? gps.coords : null);
  // The stamped photo and the position printed on it, if it had a current one.
  const [photo, setPhoto] = useState<{ uri: string; point: Point | null } | null>(null);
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
    setMessage('Stamping photo…');
    // Read time and position at the press, not after processing.
    const capturedAt = new Date();
    const fix = gps.status === 'ready' ? { ...gps.coords, timestamp: gps.timestamp } : null;
    // Never wait for the network: use only an address already found for this position.
    const lines = stampLines(fix, capturedAt, fix && addressFor(lookup, fix));
    const point = isCurrent(fix, capturedAt) ? fix : null;
    let originalUri: string | undefined;
    try {
      originalUri = (await camera.current.takePictureAsync()).uri;
      // Only the stamped copy reaches the preview, so only it can be saved.
      setPhoto({ uri: await stampPhoto(originalUri, lines), point });
      setMessage('');
    } catch (cause) {
      console.warn('Taking or stamping the photo failed', cause);
      setMessage('The photo could not be taken and stamped. Please try again.');
    } finally {
      if (originalUri) deleteTempPhoto(originalUri);
      capturing.current = false;
    }
  }

  function closePreview(nextMessage: string) {
    if (photo) deleteTempPhoto(photo.uri);
    setPhoto(null);
    setMessage(nextMessage);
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

      <LocationDetails
        gps={gps}
        lookup={lookup}
        onRequestPermission={requestPermission}
        onRetry={retry}
      />

      <View style={styles.bottomBar}>
        <Text style={styles.secondary} accessibilityLiveRegion="polite">
          {message}
        </Text>
        <Shutter onPress={takePhoto} />
      </View>

      {/* An overlay, so the camera stays mounted and keeps its zoom. */}
      {photo && (
        <PhotoPreview
          uri={photo.uri}
          point={photo.point}
          onRetake={() => closePreview('')}
          onSaved={() => closePreview('Photo saved to your gallery')}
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
