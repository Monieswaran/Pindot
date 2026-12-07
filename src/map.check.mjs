// Run with: node src/map.check.mjs
// Invented coordinates and a fake network. No map provider is contacted.
import assert from 'node:assert/strict';

import { captureStamped } from './capture.ts';
import { loadMap, MAP_ATTRIBUTION, MAX_MAP_BYTES, MAX_MAP_SIDE, mapFailureMessage, mapUrl } from './map.ts';

const point = { latitude: -1.5, longitude: 2.25 };
const url = new URL(mapUrl(point, 'test key&x'));
assert.equal(url.origin + url.pathname, 'https://maps.geoapify.com/v1/staticmap');
assert.deepEqual(
  ['style', 'zoom', 'width', 'height', 'scaleFactor'].map((name) => url.searchParams.get(name)),
  ['osm-carto', '17', '400', '400', '2'],
);
// Geoapify takes longitude first.
assert.equal(url.searchParams.get('center'), 'lonlat:2.250000,-1.500000');
assert.equal(url.searchParams.get('apiKey'), 'test key&x');
// The provider's own credit is never switched off.
assert.ok(!url.search.includes('attribution'));
for (const credit of ['Geoapify', 'OpenStreetMap', 'OpenMapTiles']) assert.ok(MAP_ATTRIBUTION.includes(credit));

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]);
const respond = (status, body = png) => async () => new Response(body, { status });
const calls = [];
const recording = async (address) => {
  calls.push(address);
  return new Response(png);
};
assert.deepEqual(await loadMap(point, 'k', { request: recording }), { bytes: png });
assert.equal(calls[0], mapUrl(point, 'k'));

// Without a position or a key, nothing is sent.
assert.deepEqual(await loadMap(null, 'k', { request: recording }), { failure: 'noLocation' });
assert.deepEqual(await loadMap(point, '', { request: recording }), { failure: 'noKey' });
assert.equal(calls.length, 1);

for (const [request, failure] of [
  [respond(401), 'rejected'],
  [respond(403), 'rejected'],
  [respond(429), 'quota'],
  [respond(500), 'service'],
  [respond(200, '{"error":"no"}'), 'invalid'],
  [respond(200, new Uint8Array()), 'invalid'],
  [async () => Promise.reject(new TypeError('offline')), 'network'],
  [async () => ({ ok: true, status: 200, arrayBuffer: () => Promise.reject(new Error('unreadable')) }), 'invalid'],
]) {
  assert.deepEqual(await loadMap(point, 'k', { request }), { failure });
  assert.ok(mapFailureMessage[failure]);
}
// Oversized maps are refused before decoding, and the photo is still saved without one.
{
  let read = false;
  const huge = async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-length': String(MAX_MAP_BYTES + 1) }),
    arrayBuffer: async () => {
      read = true;
      return png.buffer;
    },
  });
  assert.deepEqual(await loadMap(point, 'k', { request: huge }), { failure: 'invalid' });
  assert.ok(!read, 'an announced oversized body is not read');
  const big = new Uint8Array(MAX_MAP_BYTES + 1);
  big.set(png);
  assert.deepEqual(await loadMap(point, 'k', { request: respond(200, big) }), { failure: 'invalid' });
  const header = (width, height) => {
    const bytes = new Uint8Array(33);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(bytes.buffer);
    view.setUint32(16, width);
    view.setUint32(20, height);
    return bytes;
  };
  assert.deepEqual(await loadMap(point, 'k', { request: respond(200, header(800, 800)) }), { bytes: header(800, 800) });
  assert.deepEqual(await loadMap(point, 'k', { request: respond(200, header(MAX_MAP_SIDE, MAX_MAP_SIDE)) }), {
    bytes: header(MAX_MAP_SIDE, MAX_MAP_SIDE),
  });
  for (const [width, height] of [[MAX_MAP_SIDE + 1, 800], [800, 100_000]]) {
    assert.deepEqual(await loadMap(point, 'k', { request: respond(200, header(width, height)) }), { failure: 'invalid' });
  }
}
const hang = (address, { signal }) =>
  new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
assert.deepEqual(await loadMap(point, 'k', { request: hang, timeoutMs: 20 }), { failure: 'timeout' });

function steps(overrides = {}) {
  const log = { removed: [], mapFor: [], stamped: [] };
  return {
    log,
    takePicture: async () => 'original.jpg',
    loadMap: async (at) => {
      log.mapFor.push(at);
      return { bytes: png };
    },
    stamp: async (uri, lines, map) => {
      log.stamped.push({ uri, lines, map });
      return { uri: 'stamped.jpg', hasMap: map !== null };
    },
    remove: (uri) => log.removed.push(uri),
    ...overrides,
  };
}

{
  const s = steps();
  const result = await captureStamped(point, ['Mockville'], s);
  // The map is requested for the very position that is stamped, once per photo.
  assert.deepEqual(s.log.mapFor, [point]);
  assert.deepEqual(result, { uri: 'stamped.jpg', point, mapFailure: null });
  assert.deepEqual(s.log.stamped, [{ uri: 'original.jpg', lines: ['Mockville'], map: png }]);
  assert.deepEqual(s.log.removed, ['original.jpg']);
  // A retake fetches a new map and never reuses the last one.
  await captureStamped({ latitude: 3, longitude: 4 }, [], s);
  assert.deepEqual(s.log.mapFor[1], { latitude: 3, longitude: 4 });
}
{
  // A failed map still gives a stamped photo, and says why there is no map.
  const s = steps({ loadMap: async () => ({ failure: 'network' }) });
  assert.equal((await captureStamped(point, [], s)).mapFailure, 'network');
  assert.equal(s.log.stamped[0].map, null);
}
{
  // An image the renderer cannot decode is reported, not hidden.
  const s = steps({ stamp: async () => ({ uri: 'stamped.jpg', hasMap: false }) });
  assert.equal((await captureStamped(point, [], s)).mapFailure, 'invalid');
}
{
  // A stamping failure gives no photo to save, and removes the unstamped one.
  const s = steps({ stamp: async () => Promise.reject(new Error('no memory')) });
  await assert.rejects(captureStamped(point, [], s), /no memory/);
  assert.deepEqual(s.log.removed, ['original.jpg']);
}
console.log('map checks passed');
