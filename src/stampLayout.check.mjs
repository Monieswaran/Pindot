// Run with: node src/stampLayout.check.mjs
// Checks text and positions. It does not draw pixels; check those on a phone.
import assert from 'node:assert/strict';

import { stampLines } from './gps.ts';
import { layoutStamp, wrapText } from './stampLayout.ts';

const byLength = (text) => Array.from(text).length;
assert.deepEqual(wrapText('short', 10, byLength), ['short']);
assert.deepEqual(wrapText('alpha beta gamma', 10, byLength), ['alpha beta', 'gamma']);
const cut = wrapText('alpha beta gamma delta epsilon', 10, byLength);
assert.equal(cut.length, 2);
assert.ok(cut[1].endsWith('…') && byLength(cut[1]) <= 10);
// One word with no spaces is still contained.
assert.ok(wrapText('x'.repeat(50), 10, byLength).every((line) => byLength(line) <= 10));

const measure = (text, size) => text.length * size * 0.55;
const at = new Date(2026, 0, 5, 4, 7, 9);
const fix = { latitude: 1, longitude: 2, accuracy: 8, timestamp: at.getTime() };
const address = ['Example Tower, 12 Sample Road', 'Test Quarter, Mockville, Demo State, Nowhere '.repeat(3)];
const withAddress = stampLines(fix, at, address);
const without = stampLines(fix, at);

for (const [width, height] of [[3024, 4032], [4032, 3024], [720, 1280], [1080, 1080]]) {
  for (const lines of [withAddress, without]) {
    const { panel, texts } = layoutStamp(lines, width, height, measure);
    assert.ok(panel.x > 0 && panel.y > 0);
    assert.ok(panel.x + panel.width <= width && panel.y + panel.height <= height);
    // The stamp stays compact.
    assert.ok(panel.height < height * 0.4);
    for (const text of texts) {
      assert.ok(text.x + measure(text.text, text.size) <= panel.x + panel.width + 0.01);
      assert.ok(text.y > panel.y && text.y < panel.y + panel.height);
    }
  }
}
// With a map: it fits the photo, and no text or credit overlaps it or spills out.
const credit = 'Powered by Geoapify · © OpenStreetMap contributors · © OpenMapTiles';
for (const [width, height] of [[3024, 4032], [4032, 3024], [720, 1280], [1080, 1080]]) {
  for (const lines of [withAddress, without]) {
    const { panel, map, texts } = layoutStamp(lines, width, height, measure, credit);
    assert.equal(map.width, map.height);
    assert.ok(map.width >= Math.min(width, height) * 0.2);
    assert.ok(map.x >= panel.x && map.y >= panel.y);
    assert.ok(map.x + map.width <= panel.x + panel.width && map.y + map.height <= panel.y + panel.height);
    assert.ok(panel.x + panel.width <= width && panel.y >= 0 && panel.height < height * 0.45);
    for (const text of texts) {
      assert.ok(text.x + measure(text.text, text.size) <= panel.x + panel.width + 0.01);
      assert.ok(text.y <= panel.y + panel.height);
      const top = text.y - text.size;
      assert.ok(text.x >= map.x + map.width || top >= map.y + map.height || text.y <= map.y);
    }
    // The whole credit is printed.
    const all = texts.map((text) => text.text).join(' ');
    assert.ok(all.includes('Geoapify') && all.includes('OpenStreetMap') && all.includes('OpenMapTiles'));
  }
}
assert.equal(layoutStamp(without, 1080, 1920, measure).map, null);

const drawn = (lines) => layoutStamp(lines, 3024, 4032, measure).texts.map((text) => text.text);
assert.equal(drawn(withAddress)[0], address[0]);
assert.equal(drawn(without)[0], 'Address unavailable');
assert.ok(drawn(without).some((text) => text.startsWith('Lat 1.000000')));
console.log('stamp checks passed');
