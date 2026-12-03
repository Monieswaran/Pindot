// Run with: node src/zoom.check.mjs
import assert from 'node:assert/strict';

import { clampZoom, pinchZoom } from './zoom.ts';

assert.equal(clampZoom(-1), 0);
assert.equal(clampZoom(2), 1);
assert.equal(clampZoom(0.4), 0.4);
assert.equal(pinchZoom(0.3, 1), 0.3); // fingers did not move
assert.equal(pinchZoom(0.3, 2), 0.5); // spread: zoom in
assert.equal(pinchZoom(0.1, 0.25), 0); // pinch: clamped at no zoom
assert.equal(pinchZoom(0.9, 4), 1); // clamped at maximum
assert.equal(pinchZoom(0.3, 0), 0.3);
console.log('zoom checks passed');
