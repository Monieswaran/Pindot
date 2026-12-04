import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { MAX_FIX_AGE_MS } from '../gps';

type Fix =
  | { status: 'acquiring' }
  | { status: 'ready'; coords: Location.LocationObjectCoords; timestamp: number; stale?: boolean }
  | { status: 'unavailable' };

export type LiveGps = Fix | { status: 'checking' } | { status: 'noPermission'; denied: boolean; canAskAgain: boolean };

export function useLiveGps() {
  const [permission, requestPermission, getPermission] = Location.useForegroundPermissions();
  const [fix, setFix] = useState<Fix>({ status: 'acquiring' });
  const [appActive, setAppActive] = useState(AppState.currentState !== 'background');
  // Changing this number restarts the watcher.
  const [attempt, setAttempt] = useState(0);
  const granted = permission?.granted ?? false;
  // Timestamp of the position that has grown too old to call current.
  const [staleTimestamp, setStaleTimestamp] = useState<number | null>(null);
  const timestamp = fix.status === 'ready' ? fix.timestamp : null;

  useEffect(() => {
    if (timestamp === null) return;
    const wait = Math.max(0, timestamp + MAX_FIX_AGE_MS - Date.now());
    const timer = setTimeout(() => setStaleTimestamp(timestamp), wait);
    return () => clearTimeout(timer);
  }, [timestamp]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
      // The user may have changed the permission in Settings.
      if (state === 'active') getPermission();
    });
    return () => listener.remove();
  }, [getPermission]);

  // Watch only while permitted and on screen, to save battery.
  useEffect(() => {
    if (!granted || !appActive) return;

    let stopped = false;
    let subscription: Location.LocationSubscription | undefined;
    const fail = () => {
      if (!stopped) setFix({ status: 'unavailable' });
    };

    async function start() {
      if (!(await Location.hasServicesEnabledAsync())) return fail();
      const next = await Location.watchPositionAsync(
        // distanceInterval 0: accuracy improvements arrive even when standing still.
        { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 0 },
        (position) => {
          if (!stopped) setFix({ status: 'ready', coords: position.coords, timestamp: position.timestamp });
        },
        fail,
      );
      // The effect may have been cleaned up while we were waiting.
      if (stopped) next.remove();
      else subscription = next;
    }

    start().catch(fail);
    return () => {
      stopped = true;
      subscription?.remove();
      // Never show an old position as current after a restart.
      setFix({ status: 'acquiring' });
    };
  }, [granted, appActive, attempt]);

  let gps: LiveGps =
    fix.status === 'ready' ? { ...fix, stale: fix.timestamp === staleTimestamp } : fix;
  if (!permission) gps = { status: 'checking' };
  else if (!permission.granted) {
    gps = {
      status: 'noPermission',
      denied: permission.status === 'denied',
      canAskAgain: permission.canAskAgain,
    };
  }

  return { gps, requestPermission, retry: () => setAttempt((n) => n + 1) };
}
