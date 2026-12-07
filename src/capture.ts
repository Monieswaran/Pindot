// The capture steps, with the native work passed in so the order and cleanup can be checked.
import type { Point } from './geocoding';
import type { MapFailure, MapResult } from './map';

type Steps = {
  takePicture: () => Promise<string>;
  loadMap: (point: Point | null) => Promise<MapResult>;
  stamp: (uri: string, lines: string[], map: Uint8Array | null) => Promise<{ uri: string; hasMap: boolean }>;
  remove: (uri: string) => void;
};

export type StampedPhoto = {
  uri: string;
  // The position printed on the stamp and shown on its map.
  point: Point | null;
  // Why there is no map on this photo, or null when there is one.
  mapFailure: MapFailure | null;
};

// `lines` and `point` must come from the same position, read when the shutter was pressed.
export async function captureStamped(point: Point | null, lines: string[], steps: Steps): Promise<StampedPhoto> {
  const original = await steps.takePicture();
  try {
    // Requested only once there is a photo, so a failed capture sends no position. It never rejects.
    const map = await steps.loadMap(point);
    const { uri, hasMap } = await steps.stamp(original, lines, 'bytes' in map ? map.bytes : null);
    const mapFailure = hasMap ? null : 'failure' in map ? map.failure : 'invalid';
    return { uri, point, mapFailure };
  } finally {
    // The unstamped photo is never kept.
    steps.remove(original);
  }
}
