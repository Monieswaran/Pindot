// Pure helpers for showing a GPS fix. Accuracy is the radius of uncertainty in metres.
export function formatAccuracy(accuracy: number | null): string {
  // Rounded up, so we never claim to be more precise than the phone reported.
  return accuracy === null ? 'unknown' : `±${Math.ceil(accuracy)} m`;
}

export function accuracyTone(accuracy: number | null): 'good' | 'warning' | 'error' {
  if (accuracy === null) return 'warning';
  if (accuracy <= 20) return 'good';
  return accuracy <= 50 ? 'warning' : 'error';
}

export type StampFix = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
};

// A position older than this at the moment of capture is not stamped as current.
export const MAX_FIX_AGE_MS = 10_000;

const two = (value: number) => String(value).padStart(2, '0');

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Local date and time with the offset from GMT, e.g. "04 Dec 2026 · 14:05:09 GMT+05:30".
export function formatCaptureTime(date: Date): string {
  const offset = -date.getTimezoneOffset();
  const minutes = Math.abs(offset);
  return (
    `${two(date.getDate())} ${months[date.getMonth()]} ${date.getFullYear()} · ` +
    `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())} ` +
    `GMT${offset < 0 ? '-' : '+'}${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`
  );
}

// False when there is no position, or it is too old to call current.
export function isCurrent(fix: StampFix | null, capturedAt: Date): fix is StampFix {
  return fix !== null && Math.abs(capturedAt.getTime() - fix.timestamp) <= MAX_FIX_AGE_MS;
}

// Pass only an address that was looked up for this fix (see addressFor in geocoding.ts).
export function stampLines(fix: StampFix | null, capturedAt: Date, address: string[] | null = null): string[] {
  const time = formatCaptureTime(capturedAt);
  if (!isCurrent(fix, capturedAt)) {
    return ['Location unavailable', time];
  }
  const accuracy = fix.accuracy === null ? 'unavailable' : formatAccuracy(fix.accuracy);
  return [
    ...(address ?? ['Address unavailable']),
    `Lat ${fix.latitude.toFixed(6)}   Long ${fix.longitude.toFixed(6)}`,
    `Accuracy ${accuracy}`,
    time,
  ];
}
