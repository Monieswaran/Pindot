// Run with: node src/capture.check.mjs
import assert from 'node:assert/strict';

import { isStampedTempName } from './capture.ts';

// Only the app's own stamped copies are swept from the cache, never other files.
assert.ok(isStampedTempName(`pindot-${Date.now()}.jpg`));
for (const name of ['pindot-.jpg', 'pindot-12.jpg.bak', 'xpindot-12.jpg', 'pindot-12.png', 'pindot-12a.jpg', 'Camera']) {
  assert.ok(!isStampedTempName(name), name);
}
console.log('capture checks passed');
