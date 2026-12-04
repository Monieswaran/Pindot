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
