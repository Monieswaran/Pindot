import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { addressFor, addressStatus, type Lookup, MAX_ACCURACY_M } from '../geocoding';
import { accuracyTone, formatAccuracy } from '../gps';
import type { LiveGps } from '../hooks/useLiveGps';
import { mapKey } from '../mapKey';
import { colors, fontSize, spacing } from '../theme';
import { Chip } from './Chip';

const geocoder = Platform.OS === 'ios' ? 'Apple' : 'your phone’s geocoding service (usually Google)';
// Said only when a map key is set up, because otherwise nothing is sent for maps.
const mapNote = mapKey ? ' When you take a photo, they are also sent to Geoapify for its map.' : '';

export function GpsChip({ gps }: { gps: LiveGps }) {
  switch (gps.status) {
    case 'checking':
    case 'acquiring':
      return <Chip label="Acquiring GPS" tone="warning" />;
    case 'ready':
      if (gps.stale) return <Chip label="GPS position is out of date" tone="warning" />;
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
  lookup: Lookup;
  onRequestPermission: () => void;
  onRetry: () => void;
};

export function LocationDetails({ gps, lookup, onRequestPermission, onRetry }: LocationDetailsProps) {
  if (gps.status === 'ready') {
    const { latitude, longitude, accuracy } = gps.coords;
    return (
      <View>
        {gps.stale ? (
          <Text style={styles.address} maxFontSizeMultiplier={1.3}>
            Last known position, out of date
          </Text>
        ) : (
          <AddressLines lookup={lookup} fix={gps.coords} />
        )}
        <Text style={styles.text} maxFontSizeMultiplier={1.3}>
          Lat {latitude.toFixed(6)}   Long {longitude.toFixed(6)}
        </Text>
        <Text style={styles.text} maxFontSizeMultiplier={1.3}>
          Accuracy {formatAccuracy(accuracy)}
        </Text>
        <Text style={styles.note} maxFontSizeMultiplier={1.3}>
          Addresses: coordinates are sent to {geocoder}.{mapKey ? ' Photo maps: to Geoapify.' : ''}
        </Text>
      </View>
    );
  }

  if (gps.status === 'noPermission') {
    return (
      <Action
        message={`Pindot stamps your location on photos. Your coordinates are sent to ${geocoder} to find the address.${mapNote} Anyone you share a photo with can see its location.`}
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

// Shows an address only if it was looked up for the current position.
function AddressLines({ lookup, fix }: { lookup: Lookup; fix: { latitude: number; longitude: number; accuracy: number | null } }) {
  const address = addressFor(lookup, fix);
  if (address) {
    return address.map((line) => (
      <Text key={line} style={styles.address} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {line}
      </Text>
    ));
  }

  let status = 'Finding address…';
  if (fix.accuracy === null || fix.accuracy > MAX_ACCURACY_M) status = 'Address needs better GPS accuracy';
  else if (addressStatus(lookup, fix) === 'unavailable') status = 'Address unavailable';
  return (
    <Text style={styles.address} numberOfLines={1} maxFontSizeMultiplier={1.3}>
      {status}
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
  address: { color: colors.text, fontSize: fontSize.body, textAlign: 'center' },
  note: { color: colors.textSecondary, fontSize: fontSize.small, textAlign: 'center' },
  action: { alignItems: 'center' },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.xl },
  buttonText: { color: colors.accent, fontSize: fontSize.large, fontWeight: '700' },
});
