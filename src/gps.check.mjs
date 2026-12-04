// Run with: node src/gps.check.mjs
import assert from 'node:assert/strict';

import { accuracyTone, formatAccuracy } from './gps.ts';

assert.equal(formatAccuracy(null), 'unknown');
assert.equal(formatAccuracy(8), '±8 m');
assert.equal(formatAccuracy(8.2), '±9 m');
assert.equal(accuracyTone(null), 'warning');
assert.equal(accuracyTone(20), 'good');
assert.equal(accuracyTone(20.1), 'warning');
assert.equal(accuracyTone(50), 'warning');
assert.equal(accuracyTone(51), 'error');
console.log('gps checks passed');
