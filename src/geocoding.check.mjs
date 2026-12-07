// Run with: node src/geocoding.check.mjs
// All places and coordinates here are invented. No network is used.
import assert from 'node:assert/strict';

import {
  addressFor,
  addressStatus,
  createAddressLookup,
  distanceMeters,
  emptyLookup,
  formatAddress,
  isValidPoint,
  LOOKUP_MOVE_M,
  mapsUrl,
  MATCH_RADIUS_M,
  MIN_INTERVAL_MS,
} from './geocoding.ts';

assert.ok(LOOKUP_MOVE_M <= MATCH_RADIUS_M);
assert.ok(isValidPoint({ latitude: -90, longitude: 180 }));
assert.ok(!isValidPoint({ latitude: 91, longitude: 0 }));
assert.ok(!isValidPoint({ latitude: NaN, longitude: 0 }));
assert.ok(Math.abs(distanceMeters({ latitude: 0, longitude: 0 }, { latitude: 0.001, longitude: 0 }) - 111) < 1);

const full = {
  name: 'Example Tower',
  streetNumber: '12',
  street: 'Sample Road',
  district: 'Test Quarter',
  city: 'Mockville',
  region: 'Demo State',
  country: 'Nowhere',
  postalCode: '00000',
};
assert.deepEqual(formatAddress(full), [
  'Example Tower, 12 Sample Road',
  'Test Quarter, Mockville, Demo State, Nowhere',
]);
// Repeated components are printed once, whatever their case.
assert.deepEqual(
  formatAddress({ name: 'Mockville', district: 'mockville', city: 'Mockville', region: 'Mockville', country: 'Nowhere' }),
  ['Mockville', 'Nowhere'],
);
assert.deepEqual(formatAddress({ name: '12 Sample Road', street: 'Sample Road', city: 'Mockville' }), [
  '12 Sample Road',
  'Mockville',
]);
// Numbers, postcodes and plus codes are not place names.
for (const name of ['12', '00000', 'AB12+CD Mockville']) {
  assert.deepEqual(formatAddress({ name, postalCode: '00000', city: 'Mockville' }), ['Mockville']);
}
assert.deepEqual(formatAddress({ subregion: 'Test District', country: 'Nowhere' }), ['Test District, Nowhere']);
// Empty and invalid responses give nothing rather than made-up text.
for (const raw of [undefined, null, {}, { city: null, country: '  ' }, { city: 42 }]) {
  assert.equal(formatAddress(raw), null);
}
// Third-party text cannot hide or reorder characters, or start a new line on the stamp.
assert.deepEqual(
  formatAddress({
    name: 'Example‮⁦ Tower​﻿',
    street: 'Sample\nRoad Lat 0.000000',
    city: 'Mock­ville\t\r\n',
    country: '\u0000Nowhere⁩‎',
  }),
  ['Example Tower, Sample Road Lat 0.000000', 'Mockville, Nowhere'],
);
// Joiners that some scripts need to spell words are kept.
assert.deepEqual(formatAddress({ city: 'Koc‍hi', country: 'Now‌here' }), ['Koc‍hi, Now‌here']);
// A name made only of invisible characters is no name.
assert.equal(formatAddress({ name: '‮​', city: '⁦\n' }), null);
const long = formatAddress({ name: 'Very Long Place Name '.repeat(10) })[0];
assert.ok(long.length <= 80 && long.endsWith('…'));

const here = { latitude: 1, longitude: 2, accuracy: 8 };
const moved = (meters) => ({ ...here, latitude: here.latitude + meters / 111_195 });

function setup(geocode, options = {}) {
  const state = { lookup: emptyLookup, calls: [], clock: 0, history: [] };
  const service = createAddressLookup(
    (point) => {
      state.calls.push(point);
      return geocode(point);
    },
    (lookup) => {
      state.lookup = lookup;
      state.history.push(lookup);
    },
    { now: () => state.clock, ...options },
  );
  return { state, service };
}

{
  const { state, service } = setup(async () => [full]);
  await service.update(here);
  assert.equal(addressStatus(state.history[0], here), 'pending');
  assert.equal(addressStatus(state.lookup, here), 'ready');
  // Only coordinates are sent.
  assert.deepEqual(state.calls[0], { latitude: 1, longitude: 2 });
  // Standing still sends nothing more, however long.
  state.clock = MIN_INTERVAL_MS * 10;
  await service.update(here);
  assert.equal(state.calls.length, 1);
  // A previous address never counts for a different position.
  assert.equal(addressFor(state.lookup, moved(60)), null);
  assert.equal(addressStatus(state.lookup, moved(60)), 'pending');
  await service.update(moved(60));
  assert.equal(state.calls.length, 2);
  // Moving again straight away is throttled, and gets no old address.
  await service.update(moved(200));
  assert.equal(state.calls.length, 2);
  assert.equal(addressFor(state.lookup, moved(200)), null);
}

// Network failure, service errors, empty and invalid responses, and no geocoder.
for (const geocode of [
  async () => Promise.reject(new Error('offline')),
  async () => {
    throw new Error('Could not find the Geocoder');
  },
  async () => [],
  async () => [{}],
  async () => null,
]) {
  const { state, service } = setup(geocode);
  const fix = { ...here };
  await service.update(fix);
  assert.equal(addressStatus(state.lookup, fix), 'unavailable');
  assert.equal(addressFor(state.lookup, fix), null);
  // The coordinates are left as they were.
  assert.deepEqual(fix, here);
  // A failure is retried, but only after the interval.
  state.clock = MIN_INTERVAL_MS - 1;
  await service.update(fix);
  assert.equal(state.calls.length, 1);
  state.clock = MIN_INTERVAL_MS;
  await service.update(fix);
  assert.equal(state.calls.length, 2);
}

// Timeout, and no second request while one is running.
{
  let answerLate;
  const { state, service } = setup(() => new Promise((resolve) => (answerLate = resolve)), { timeoutMs: 20 });
  const running = service.update(here);
  state.clock = MIN_INTERVAL_MS * 2;
  await service.update(moved(500));
  assert.equal(state.calls.length, 1);
  await running;
  assert.equal(addressStatus(state.lookup, here), 'unavailable');
  answerLate([full]);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(addressFor(state.lookup, here), null);
}

// A failed refresh keeps the earlier address while it still applies.
{
  let online = true;
  const { state, service } = setup(async () => (online ? [full] : Promise.reject(new Error('offline'))));
  await service.update(here);
  online = false;
  state.clock = MIN_INTERVAL_MS;
  await service.update(moved(40));
  assert.equal(state.calls.length, 2);
  assert.ok(addressFor(state.lookup, moved(40)));
  assert.equal(addressFor(state.lookup, moved(60)), null);
}

// Poor or unknown accuracy and impossible coordinates are never sent.
{
  const { state, service } = setup(async () => [full]);
  await service.update({ ...here, accuracy: 101 });
  await service.update({ ...here, accuracy: null });
  await service.update({ ...here, latitude: 200 });
  assert.equal(state.calls.length, 0);
}

const point = { latitude: -1.5, longitude: 2.25 };
assert.equal(mapsUrl(point, 'ios'), 'https://maps.apple.com/?ll=-1.500000,2.250000&q=-1.500000,2.250000');
assert.equal(mapsUrl(point, 'android'), 'https://www.google.com/maps/search/?api=1&query=-1.500000%2C2.250000');
console.log('geocoding checks passed');
