// Reverse geocoding logic with no native imports, so it can be checked with Node.
import type { LocationGeocodedAddress } from 'expo-location';

export type Point = { latitude: number; longitude: number };

// Ready-to-print lines: the place first, then the wider area. Never empty.
export type Address = string[];

// An address is used only this close to where it was looked up.
export const MATCH_RADIUS_M = 50;
// Look up again after moving this far. Must not exceed MATCH_RADIUS_M.
export const LOOKUP_MOVE_M = 30;
// Apple's CLGeocoder guidance: typically no more than one request per minute.
export const MIN_INTERVAL_MS = 60_000;
// A rougher fix could name the wrong street, so it is not looked up.
export const MAX_ACCURACY_M = 100;
export const TIMEOUT_MS = 8_000;
const MAX_LINE_LENGTH = 80;

export function isValidPoint({ latitude, longitude }: Point): boolean {
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
}

export function distanceMeters(a: Point, b: Point): number {
  const radians = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * radians) / 2) ** 2 +
    Math.cos(a.latitude * radians) *
      Math.cos(b.latitude * radians) *
      Math.sin(((b.longitude - a.longitude) * radians) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

// Place names come from a third party and are printed on a photo others trust. Invisible
// format characters (bidi overrides, zero-width spaces) could make them display as other
// text, and line breaks could fake extra stamp lines. ZWNJ and ZWJ stay: some scripts need them.
const invisible = /(?![‌‍])\p{Cf}/gu;
const breaks = /[\p{Cc}\p{Zl}\p{Zp}\s]+/gu;
const clean = (value: unknown) =>
  typeof value === 'string' ? value.replace(invisible, '').replace(breaks, ' ').trim() : '';

// Joins the parts that exist, dropping any already printed.
function join(parts: string[], seen: Set<string>): string {
  const kept = parts.filter((part) => {
    const key = part.toLowerCase();
    if (!part || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const line = kept.join(', ');
  return line.length > MAX_LINE_LENGTH ? `${line.slice(0, MAX_LINE_LENGTH - 1).trimEnd()}…` : line;
}

// Turns the platform's response into printable lines, or null if it names nothing.
export function formatAddress(raw: Partial<LocationGeocodedAddress> | null | undefined): Address | null {
  if (!raw) return null;
  const street = clean(raw.street);
  const number = clean(raw.streetNumber);
  let name = clean(raw.name);
  // Bare house numbers, postcodes and plus codes mean nothing to a reader.
  if (/^[\d\s/-]+$/.test(name) || name === clean(raw.postalCode) || /^\w{4,8}\+\w{2,3}\b/.test(name)) {
    name = '';
  }
  const streetLine = street && number ? `${number} ${street}` : street;
  // The name often already contains the street, as in "10 Example Road".
  const place = name.toLowerCase().includes(street.toLowerCase()) && street ? [name] : [name, streetLine];

  const seen = new Set<string>();
  const first = join(place, seen);
  const area = join(
    [clean(raw.district), clean(raw.city) || clean(raw.subregion), clean(raw.region), clean(raw.country)],
    seen,
  );
  const lines = [first, area].filter(Boolean);
  return lines.length > 0 ? lines : null;
}

export type Lookup = {
  // The last finished lookup. A null address means it failed or found nothing.
  done: { point: Point; address: Address | null } | null;
  // Where the request in progress was made from.
  pending: Point | null;
};

export const emptyLookup: Lookup = { done: null, pending: null };

const near = (a: Point, b: Point) => distanceMeters(a, b) <= MATCH_RADIUS_M;

// The only way to read an address: it must belong to this position.
export function addressFor(lookup: Lookup, point: Point): Address | null {
  return lookup.done && near(lookup.done.point, point) ? lookup.done.address : null;
}

export function addressStatus(lookup: Lookup, point: Point): 'ready' | 'pending' | 'unavailable' {
  if (addressFor(lookup, point)) return 'ready';
  if (lookup.pending && near(lookup.pending, point)) return 'pending';
  if (lookup.done && near(lookup.done.point, point)) return 'unavailable';
  return 'pending';
}

type Geocode = (point: Point) => Promise<Partial<LocationGeocodedAddress>[]>;

// Keeps one result in memory. Call update() with every new position.
export function createAddressLookup(
  geocode: Geocode,
  onChange: (lookup: Lookup) => void,
  { now = Date.now, timeoutMs = TIMEOUT_MS } = {},
) {
  let lookup = emptyLookup;
  let requestedAt = -Infinity;

  const publish = (next: Lookup) => {
    lookup = next;
    onChange(next);
  };

  return {
    async update({ latitude, longitude, accuracy }: Point & { accuracy: number | null }) {
      // Send the coordinates and nothing else.
      const point = { latitude, longitude };
      if (lookup.pending || !isValidPoint(point)) return;
      if (accuracy === null || accuracy > MAX_ACCURACY_M) return;
      const { done } = lookup;
      if (done?.address && distanceMeters(done.point, point) <= LOOKUP_MOVE_M) return;
      if (now() - requestedAt < MIN_INTERVAL_MS) return;

      requestedAt = now();
      publish({ done, pending: point });
      let timer: ReturnType<typeof setTimeout> | undefined;
      let address: Address | null = null;
      try {
        // The native request cannot be cancelled; after the timeout its answer is ignored.
        const results = await Promise.race([
          geocode(point),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error('Address lookup timed out')), timeoutMs);
          }),
        ]);
        address = formatAddress(results[0]);
      } catch {
        // Offline, refused and timed out look the same to the user. Nothing is logged,
        // because error text can contain coordinates.
      } finally {
        clearTimeout(timer);
      }
      // A failed refresh must not discard an address that still applies here.
      const keep = !address && done && addressFor({ done, pending: null }, point);
      publish({ done: keep ? done : { point, address }, pending: null });
    },
  };
}

// A link for the user to open. Nothing is sent until they do.
export function mapsUrl({ latitude, longitude }: Point, os: string): string {
  const position = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  return os === 'ios'
    ? `https://maps.apple.com/?ll=${position}&q=${position}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(position)}`;
}
