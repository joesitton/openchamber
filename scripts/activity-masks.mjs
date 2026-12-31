// Draws the animated masks the browser plays itself: the live label's sweep and the working mark's
// five motions (scripts/icons/working-dots.mjs). Regenerate with Node 24: node scripts/activity-masks.mjs
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import { BOX, DOTS, dotOpacity, GRID, MOTIONS, PITCH, RADIUS } from './icons/working-dots.mjs';

const uint32 = (...values) => {
  const bytes = Buffer.alloc(4 * values.length);
  values.forEach((value, i) => bytes.writeUInt32BE(value, i * 4));
  return bytes;
};

const chunk = (type, ...parts) => {
  const data = Buffer.concat([Buffer.from(type), ...parts]);
  return Buffer.concat([uint32(data.length - 4), data, uint32(crc32(data))]);
};

// Hold the last emitted frame while every pixel is within 3% opacity of
// it. Always compare against the displayed frame, so small changes cannot
// accumulate into a visible jump. Keep both the clock and the loop length.
// A frame lasts `delay` ticks of 1/`ticks` second.
function mask({ width, height, frames, delay, ticks, alpha }) {
  const size = uint32(width, height);
  const timeline = [];
  for (let frame = 0; frame < frames; frame++) {
    const stride = 1 + 2 * width;
    const pixels = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        pixels[y * stride + 2 * x + 2] = alpha(x, y, frame);
      }
    }
    const last = timeline.at(-1);
    if (last && pixels.every((value, i) => Math.abs(value - last.pixels[i]) <= 7)) {
      last.duration += delay;
    } else {
      timeline.push({ pixels, duration: delay });
    }
  }
  const chunks = [
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', size, Buffer.from([8, 4, 0, 0, 0])),
    chunk('acTL', uint32(timeline.length, 0)),
  ];
  let sequence = 0;
  for (const { pixels, duration } of timeline) {
    chunks.push(chunk('fcTL', uint32(sequence++), size, uint32(0, 0), Buffer.from([0, duration, 0, ticks, 0, 0])));
    const data = deflateSync(pixels);
    chunks.push(sequence === 1 ? chunk('IDAT', data) : chunk('fdAT', uint32(sequence++), data));
  }
  chunks.push(chunk('IEND'));
  return Buffer.concat(chunks);
}

// The band travels two label widths in 2.5 s. Both ends are outside the text.
const sweep = (rtl) => mask({
  width: 128, height: 1, frames: 50, delay: 5, ticks: 100,
  alpha: (x, _, frame) => {
    const position = ((rtl ? 127 - x : x) + 0.5) / 128;
    const distance = Math.abs(position - (2 * frame / 50 - 0.5));
    return Math.round(160 + 95 * Math.max(0, 1 - distance / 0.39));
  },
});

// Every dot owns a square of texels as wide as the space between two dots, so
// smoothing blends neighbors only in the gap that the round dots (`stillDots`) cut away.
const TEXELS = 3;
// Each motion runs on its own clock, so two of them can draw in different screen frames. A lower
// rate caps that cost; 20 a second divides evenly into 60 and 120 Hz and still reads as a fade.
const WORKING_FPS = 20;

const dotAt = new Map(DOTS.map((dot) => [dot.y * GRID + dot.x, dot]));

const working = (motion) => {
  const frames = Math.round(MOTIONS[motion].seconds * WORKING_FPS);
  return mask({
    width: GRID * TEXELS, height: GRID * TEXELS, frames, delay: 1, ticks: WORKING_FPS,
    alpha: (x, y, frame) => {
      const dot = dotAt.get(Math.floor(y / TEXELS) * GRID + Math.floor(x / TEXELS));
      return dot ? Math.round(255 * dotOpacity(motion, dot, frame / frames)) : 0;
    },
  });
};

const stillDots = () => {
  const center = (cell) => +(RADIUS + PITCH * cell).toFixed(3);
  const circles = DOTS.map(({ x, y }) => `<circle cx="${center(x)}" cy="${center(y)}" r="${RADIUS}"/>`).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX} ${BOX}">${circles}</svg>\n`);
};

/** File name in packages/ui/src/assets to its contents. */
export const activityMasks = () => new Map([
  ['working-dots.svg', stillDots()],
  ['sweep.png', sweep(false)],
  ['sweep-rtl.png', sweep(true)],
  ...Object.keys(MOTIONS).map((motion) => [`working-${motion}.png`, working(motion)]),
]);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [name, contents] of activityMasks()) {
    writeFileSync(new URL(`../packages/ui/src/assets/${name}`, import.meta.url), contents);
  }
}
