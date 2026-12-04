import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import { createAddressLookup, emptyLookup } from '../geocoding';

type Fix = { latitude: number; longitude: number; accuracy: number | null };

// Looks up the address with the phone's own geocoder (Apple on iOS, usually Google on
// Android). Pass null when there is no current position: nothing is then sent.
export function useAddress(fix: Fix | null) {
  const [lookup, setLookup] = useState(emptyLookup);
  const [service] = useState(() => createAddressLookup(Location.reverseGeocodeAsync, setLookup));

  // The GPS watcher stops in the background, so fix is then null and nothing runs.
  useEffect(() => {
    if (fix) service.update(fix);
  }, [fix, service]);

  return lookup;
}
