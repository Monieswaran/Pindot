// CameraView zoom is 0 (none) to 1 (device maximum), not a magnification factor.
export function clampZoom(value: number): number {
  return Math.min(1, Math.max(0, value));
}

// How much zoom one doubling of the finger distance adds. Tune on a real phone.
const PINCH_SENSITIVITY = 0.2;

export function pinchZoom(startZoom: number, distanceRatio: number): number {
  // Fingers on the same point would give log2(0) = -Infinity.
  if (!(distanceRatio > 0)) return startZoom;
  return clampZoom(startZoom + Math.log2(distanceRatio) * PINCH_SENSITIVITY);
}
