// Static map image from Geoapify. No native imports, so it can be checked with Node.
import type { Point } from './geocoding';

// Printed on every stamp that contains a map. Required by Geoapify's free plan and by
// the map data licences; do not shorten.
export const MAP_ATTRIBUTION = 'Powered by Geoapify · © OpenStreetMap contributors · © OpenMapTiles';

// Real requests have taken from 3 to 7 seconds.
const TIMEOUT_MS = 12_000;

export type MapFailure =
  | 'noLocation'
  | 'noKey'
  | 'rejected'
  | 'quota'
  | 'network'
  | 'timeout'
  | 'service'
  | 'invalid';

export type MapResult = { bytes: Uint8Array } | { failure: MapFailure };

export const mapFailureMessage: Record<MapFailure, string> = {
  noLocation: 'there was no current location',
  noKey: 'no map key is set up',
  rejected: 'the map service refused the key',
  quota: 'the map limit has been reached',
  network: 'the map service could not be reached',
  timeout: 'the map took too long',
  service: 'the map service had an error',
  invalid: 'the map image was not usable',
};

// The map is centred on the position, so a marker drawn at its centre marks it.
// 400 x 400 at scale 2 gives an 800 px image. osm-carto at zoom 17 showed the most street
// detail and contrast; 18 and 19 lost the surrounding streets.
export function mapUrl({ latitude, longitude }: Point, key: string): string {
  return (
    'https://maps.geoapify.com/v1/staticmap?style=osm-carto&width=400&height=400&scaleFactor=2' +
    `&format=png&zoom=17&center=lonlat:${longitude.toFixed(6)},${latitude.toFixed(6)}` +
    `&apiKey=${encodeURIComponent(key)}`
  );
}

const isImage = (bytes: Uint8Array) =>
  (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) || // PNG
  (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff); // JPEG

// Never throws and never logs: the address of the request holds the key and the position.
export async function loadMap(
  point: Point | null,
  key: string,
  { request = fetch, timeoutMs = TIMEOUT_MS } = {},
): Promise<MapResult> {
  if (!point) return { failure: 'noLocation' };
  if (!key) return { failure: 'noKey' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let answered = false;
  try {
    const response = await request(mapUrl(point, key), { signal: controller.signal });
    answered = true;
    if (response.status === 401 || response.status === 403) return { failure: 'rejected' };
    if (response.status === 429) return { failure: 'quota' };
    if (!response.ok) return { failure: 'service' };
    const bytes = new Uint8Array(await response.arrayBuffer());
    return isImage(bytes) ? { bytes } : { failure: 'invalid' };
  } catch {
    if (controller.signal.aborted) return { failure: 'timeout' };
    // After an answer arrived, an unreadable body is a bad image, not an outage.
    return { failure: answered ? 'invalid' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}
