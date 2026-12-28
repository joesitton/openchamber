import { describe, expect, it } from 'vitest';

import { createScreenReplay } from './screen-replay.js';

describe('screen replay', () => {
  it('drops what a clear erased and keeps the modes set before it', () => {
    const screen = createScreenReplay();
    screen.observe('\u001b[?1049h\u001b[?1002hold text');
    screen.observe('\u001b[2Jnew text');
    expect(screen.replay()).toBe('\u001b[?1049h\u001b[?1002h\u001b[2Jnew text');
  });

  it('replays the last value of a mode and never leaves output synchronized', () => {
    const screen = createScreenReplay();
    screen.observe('\u001b[?25l\u001b[?2026h\u001b[?25h\u001b[2Jx');
    expect(screen.replay()).toBe('\u001b[?25h\u001b[2Jx');
  });

  it('forgets keyboard flags the program popped', () => {
    const screen = createScreenReplay();
    screen.observe('\u001b[>1u\u001b[>3u\u001b[<u\u001b[2J');
    expect(screen.replay()).toBe('\u001b[>1u\u001b[2J');
  });

  it('keeps only the modes once the drawing passes its limit, until the next clear', () => {
    const screen = createScreenReplay();
    screen.observe('\u001b[?1049h');
    screen.observe('x'.repeat(600 * 1024));
    expect(screen.replay()).toBe('\u001b[?1049h');
    screen.observe('\u001b[2Jfresh');
    expect(screen.replay()).toBe('\u001b[?1049h\u001b[2Jfresh');
  });
});
