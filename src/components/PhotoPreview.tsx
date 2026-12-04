import { requestPermissionsAsync, Asset } from 'expo-media-library';
import { useRef, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { mapsUrl, type Point } from '../geocoding';
import { type MapFailure, mapFailureMessage } from '../map';
import { colors, fontSize, radius, spacing } from '../theme';

type PhotoPreviewProps = {
  uri: string;
  // Where the photo was stamped; null when the stamp has no location.
  point: Point | null;
  // Why the photo has no map, or null when it has one.
  mapFailure: MapFailure | null;
  onRetake: () => void;
  onSaved: () => void;
};

export function PhotoPreview({ uri, point, mapFailure, onRetake, onSaved }: PhotoPreviewProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [openSettings, setOpenSettings] = useState(false);
  // State updates too late to stop a fast double tap from saving twice.
  const busy = useRef(false);

  async function save() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    setOpenSettings(false);
    try {
      // Write-only: Pindot never needs to read the user's gallery.
      const permission = await requestPermissionsAsync(true, ['photo']);
      if (!permission.granted) {
        setError('Pindot needs permission to save photos to your gallery.');
        setOpenSettings(!permission.canAskAgain);
        return;
      }
      await Asset.create(uri);
      onSaved();
    } catch (cause) {
      console.warn('Saving the photo failed', cause);
      setError('The photo could not be saved. Please try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function openMap(at: Point) {
    setError('');
    try {
      // An https link: it opens the maps app, or the browser if there is none.
      await Linking.openURL(mapsUrl(at, Platform.OS));
    } catch {
      setError('The map could not be opened.');
    }
  }

  // The Android back button counts as Retake, but not while a save is running.
  function retake() {
    if (!busy.current) onRetake();
  }

  return (
    <Modal animationType="fade" onRequestClose={retake}>
      {/* A modal is a separate native window, so it needs its own provider. */}
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <Image
            source={{ uri }}
            resizeMode="contain"
            style={styles.photo}
            accessible
            accessibilityLabel={`Captured photo with location stamp${mapFailure ? '' : ' and map'}`}
          />
          {mapFailure && (
            <Text style={styles.notice} accessibilityLiveRegion="polite">
              No map on this photo: {mapFailureMessage[mapFailure]}.
            </Text>
          )}
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          {openSettings && <Button label="Open settings" onPress={() => Linking.openSettings()} />}
          {point && (
            <Button
              label={Platform.OS === 'ios' ? 'Open in Apple Maps' : 'Open in Google Maps'}
              onPress={() => openMap(point)}
              disabled={saving}
            />
          )}
          <View style={styles.actions}>
            <Button label="Retake" onPress={retake} disabled={saving} />
            <Button label={saving ? 'Saving…' : mapFailure ? 'Save without map' : 'Save'} onPress={save} disabled={saving} primary />
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
};

function Button({ label, onPress, disabled = false, primary = false }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        primary && styles.primary,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.label, primary && styles.primaryLabel]} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
  photo: { flex: 1, alignSelf: 'stretch' },
  notice: { color: colors.warning, fontSize: fontSize.body, textAlign: 'center' },
  error: { color: colors.error, fontSize: fontSize.body, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.md },
  button: {
    flexGrow: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.border,
  },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  dimmed: { opacity: 0.6 },
  label: { color: colors.text, fontSize: fontSize.large, fontWeight: '700' },
  primaryLabel: { color: colors.background },
});
