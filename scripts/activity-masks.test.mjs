import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';

import { activityMasks } from './activity-masks.mjs';
import { statusMarkGlyphs } from './icons/status-marks.mjs';
import { iconSpriteData } from '../packages/ui/src/components/icon/sprite.ts';

// Compared after inflating, because zlib builds compress the same frames to different bytes.
const framesOf = (png) => {
  const frames = [];
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('latin1', offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    frames.push([type, (type === 'IDAT' ? inflateSync(data) : type === 'fdAT' ? inflateSync(data.subarray(4)) : data).toString('hex')]);
    offset += length + 12;
  }
  return frames;
};

test('the committed animated masks match the source that draws them', () => {
  for (const [name, contents] of activityMasks()) {
    const committed = readFileSync(new URL(`../packages/ui/src/assets/${name}`, import.meta.url));
    const read = name.endsWith('.png') ? framesOf : String;
    assert.deepEqual(read(committed), read(contents), `${name} is stale: run node scripts/activity-masks.mjs`);
  }
});

test('the icon sprite holds the status marks as they are drawn', () => {
  for (const [name, content] of statusMarkGlyphs) {
    assert.equal(iconSpriteData[name], content, `${name} is stale: run bun run icons:generate`);
  }
});
