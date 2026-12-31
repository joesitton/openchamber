import { describe, expect, test } from 'bun:test';
import { SESSION_TAB_EDGE_FADE_PX, sessionTabRevealDelta, sessionTabsChatInsets, waitingTabsPerSide } from './sessionTabReveal';

const viewport = { left: 0, right: 420 };

describe('tab bar beside panels', () => {
  const bar = { left: 300, right: 1200 };

  test('ends at the chat on the side a panel is open', () => {
    expect(sessionTabsChatInsets(bar, { left: 260, right: 1400 }, 16)).toEqual({ left: 0, right: 0 });
    expect(sessionTabsChatInsets(bar, { left: 260, right: 800 }, 16)).toEqual({ left: 0, right: 400 });
    expect(sessionTabsChatInsets(bar, { left: 700, right: 1400 }, 16)).toEqual({ left: 400, right: 0 });
  });

  test('keeps room for one tab beside a chat too narrow for it, at any interface font size', () => {
    // A tab is 11rem, the list button 3rem, the new-session button 1.75rem, and the feet 16px.
    for (const remPx of [8, 16, 20, 32]) {
      const { left, right } = sessionTabsChatInsets(bar, { left: 260, right: 320 }, remPx);
      expect(left).toBe(0);
      expect(bar.right - bar.left - right).toBe((11 + 3 + 1.75) * remPx + 16);
    }
    expect(sessionTabsChatInsets({ left: 0, right: 200 }, { left: 50, right: 100 }, 16)).toEqual({ left: 0, right: 0 });
  });
});

describe('session tab reveal', () => {
  test('a tab that already fits with room at both ends does not move', () => {
    expect(sessionTabRevealDelta(viewport, { left: 100, right: 300 })).toBe(0);
  });

  test('a tab flush in the fade zone is pulled clear of the end edge', () => {
    expect(sessionTabRevealDelta(viewport, { left: 100, right: 420 })).toBe(SESSION_TAB_EDGE_FADE_PX);
  });

  test('a tab flush in the start fade is pushed clear of the start edge', () => {
    expect(sessionTabRevealDelta(viewport, { left: 0, right: 200 })).toBe(-SESSION_TAB_EDGE_FADE_PX);
  });

  test('resting exactly on both inset limits is already enough', () => {
    const inset = SESSION_TAB_EDGE_FADE_PX;
    expect(sessionTabRevealDelta(viewport, { left: inset, right: viewport.right - inset })).toBe(0);
  });

  test('a tab wider than the two insets keeps its end edge and clips the start', () => {
    expect(sessionTabRevealDelta(viewport, { left: 0, right: 500 })).toBe(500 - (viewport.right - SESSION_TAB_EDGE_FADE_PX));
  });

  test('the inset can be overridden for a wider fade', () => {
    expect(sessionTabRevealDelta(viewport, { left: 100, right: 420 }, 40)).toBe(40);
    expect(sessionTabRevealDelta(viewport, { left: 0, right: 200 }, 40)).toBe(-40);
  });

  test('counts a waiting tab under the alert only once another one is out of the strip', () => {
    const strip = { left: 0, right: 400 };
    const covered = { id: 'covered', rect: { left: 300, right: 476 } };
    const inView = { id: 'in view', rect: { left: 100, right: 276 } };
    const out = { id: 'out', rect: { left: 482, right: 658 } };
    expect(waitingTabsPerSide(strip, [inView, covered])).toEqual({ left: [], right: [] });
    expect(waitingTabsPerSide(strip, [inView, covered, out])).toEqual({ left: [], right: ['covered', 'out'] });
    expect(waitingTabsPerSide({ left: 400, right: 800 }, [inView, covered])).toEqual({ left: ['in view', 'covered'], right: [] });
  });

  test('centres a tab when the strip has no room for both insets', () => {
    expect(sessionTabRevealDelta({ left: 0, right: 200 }, { left: 300, right: 476 }, 80)).toBe(288);
  });
});
