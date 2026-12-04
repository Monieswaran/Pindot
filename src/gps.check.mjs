// Run with: node src/gps.check.mjs
import assert from 'node:assert/strict';

import { accuracyTone, formatAccuracy, formatCaptureTime, stampLines } from './gps.ts';

assert.equal(formatAccuracy(null), 'unknown');
assert.equal(formatAccuracy(8), '±8 m');
assert.equal(formatAccuracy(8.2), '±9 m');
assert.equal(accuracyTone(null), 'warning');
assert.equal(accuracyTone(20), 'good');
assert.equal(accuracyTone(20.1), 'warning');
assert.equal(accuracyTone(50), 'warning');
assert.equal(accuracyTone(51), 'error');
const at = new Date(2026, 0, 5, 4, 7, 9);
assert.match(formatCaptureTime(at), /^05 Jan 2026 · 04:07:09 GMT[+-]\d\d:\d\d$/);
// getTimezoneOffset is positive west of UTC, so the sign flips.
const zoned = (minutes) => {
  const date = new Date(at);
  date.getTimezoneOffset = () => minutes;
  return formatCaptureTime(date).slice(-9);
};
assert.equal(zoned(-330), 'GMT+05:30');
assert.equal(zoned(210), 'GMT-03:30');
assert.equal(zoned(0), 'GMT+00:00');

const fix = { latitude: -12.5, longitude: 77.25, accuracy: 8.2, timestamp: at.getTime() - 10_000 };
assert.deepEqual(stampLines(fix, at).slice(0, 3), [
  'Address unavailable',
  'Lat -12.500000   Long 77.250000',
  'Accuracy ±9 m',
]);
assert.deepEqual(stampLines(fix, at, ['Example Tower', 'Mockville']).slice(0, 3), [
  'Example Tower',
  'Mockville',
  'Lat -12.500000   Long 77.250000',
]);
assert.equal(stampLines({ ...fix, accuracy: null }, at)[2], 'Accuracy unavailable');
// Missing or stale positions must never appear on a photo.
assert.deepEqual(stampLines(null, at), ['Location unavailable', formatCaptureTime(at)]);
// A stale position takes its address with it.
assert.deepEqual(stampLines({ ...fix, timestamp: at.getTime() - 10_001 }, at, ['Example Tower']), [
  'Location unavailable',
  formatCaptureTime(at),
]);
console.log('gps checks passed');
