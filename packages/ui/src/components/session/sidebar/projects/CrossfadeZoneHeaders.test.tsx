import React, { act } from 'react';
import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';

/** Whether a clip leaves the rows at height `y` visible. */
const showsRowAt = (clip: string, y: number): boolean => {
  const inset = /^inset\(([\d.]+)px/.exec(clip);
  if (inset) return y > Number(inset[1]);
  const box = 10_000;
  const pixels = (value: string) => (value.endsWith('%') ? box * Number.parseFloat(value) / 100 : Number.parseFloat(value));
  const points = clip.slice(clip.indexOf('(') + 1, -1).split(',').map((point) => point.trim().split(/\s+/).map(pixels));
  let inside = false;
  points.forEach(([x1, y1], index) => {
    const [x2, y2] = points[(index + 1) % points.length];
    if ((y1 > y) !== (y2 > y) && box / 2 < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
  });
  return inside;
};

test('uses virtual row starts for zone handoffs, and hides only the rows behind the header', async () => {
  const dom = new Window({ url: 'http://localhost' });
  Object.defineProperty(dom, 'matchMedia', {
    configurable: true,
    value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  });
  const originals = new Map<string, PropertyDescriptor | undefined>();
  const globals = {
    window: dom,
    document: dom.document,
    navigator: dom.navigator,
    Node: dom.Node,
    Element: dom.Element,
    HTMLElement: dom.HTMLElement,
    Event: dom.Event,
    MutationObserver: dom.MutationObserver,
    ResizeObserver: dom.ResizeObserver,
    requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
    cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of Object.entries(globals)) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }

  const container = document.createElement('div');
  document.body.append(container);
  const { createRoot } = await import('react-dom/client');
  const { CrossfadeZoneHeader, CrossfadeZoneHeaders } = await import('./CrossfadeZoneHeaders');
  const root = createRoot(container);
  const scrollRef = React.createRef<HTMLDivElement>();

  try {
    await act(async () => root.render(
      <CrossfadeZoneHeaders scrollRef={scrollRef}>
        <div ref={scrollRef}>
          <div data-sidebar-virtual-start="0"><CrossfadeZoneHeader><button type="button">First</button></CrossfadeZoneHeader></div>
          <div data-sidebar-virtual-start="100"><CrossfadeZoneHeader>Second</CrossfadeZoneHeader></div>
        </div>
      </CrossfadeZoneHeaders>,
    ));

    const layer = container.querySelector<HTMLElement>('[data-sidebar-crossfade-layer]');
    expect(layer?.textContent).toBe('First');

    const scroller = scrollRef.current;
    if (!scroller) throw new Error('Missing test scroller');
    scroller.scrollTop = 100;
    scroller.dispatchEvent(new Event('scroll'));
    expect(layer?.textContent).toBe('Second');

    // The next header pushes the pinned one out, and closes the row fade before it arrives.
    dom.HTMLElement.prototype.getBoundingClientRect = () => new dom.DOMRect(0, 0, 200, 28);
    const drawnAt = (scrollTop: number) => {
      scroller.scrollTop = scrollTop;
      scroller.dispatchEvent(new Event('scroll'));
      const frame = scroller.parentElement?.style;
      return [layer?.textContent, layer?.style.translate, frame?.getPropertyValue('--oc-pinned-header-height'), frame?.getPropertyValue('--oc-pinned-header-fade')];
    };
    drawnAt(100);
    expect(drawnAt(40)).toEqual(['First', '', '28px', '24px']);
    expect(drawnAt(62)).toEqual(['First', '', '28px', '10px']);
    expect(drawnAt(90)).toEqual(['First', '0 -18px', '10px', '0px']);
    expect(drawnAt(100)).toEqual(['Second', '', '28px', '0px']);

    // A header clicked a moment ago keeps focus. Chromium scrolls a moved
    // focused element into view; handing it back to its section above the
    // viewport must not throw the list back to the top.
    scroller.scrollTop = 0;
    scroller.dispatchEvent(new Event('scroll'));
    const button = layer?.querySelector('button');
    if (!button) throw new Error('Missing focusable header');
    button.focus();
    const prototype = dom.HTMLElement.prototype as unknown as { moveBefore?: (node: Node, child: Node | null) => void };
    prototype.moveBefore = function moveBefore(this: HTMLElement, node: Node, child: Node | null) {
      const movesFocus = node.contains(document.activeElement);
      this.insertBefore(node, child);
      if (movesFocus && !this.closest('[data-sidebar-crossfade-layer]')) scroller.scrollTop = 0;
    };
    try {
      scroller.scrollTop = 100;
      scroller.dispatchEvent(new Event('scroll'));
      expect(scroller.scrollTop).toBe(100);
      expect(layer?.textContent).toBe('Second');
    } finally {
      delete prototype.moveBefore;
    }

    // In the see-through window rows are cut out behind the header. The screen can scroll up
    // before the scroll event arrives, so the cut may not reach the rows above the header.
    await act(async () => root.render(
      <div className="oc-glass-workspace"><div data-left-sidebar="">
        <CrossfadeZoneHeaders scrollRef={scrollRef}>
          <div ref={scrollRef}><div data-sidebar-virtual-ready="true">
            <div data-sidebar-virtual-start="0"><CrossfadeZoneHeader>First</CrossfadeZoneHeader></div>
          </div></div>
        </CrossfadeZoneHeaders>
      </div></div>,
    ));
    const glassScroller = scrollRef.current;
    const rows = container.querySelector<HTMLElement>('[data-sidebar-virtual-ready]');
    if (!glassScroller || !rows) throw new Error('Missing see-through list');
    glassScroller.scrollTop = 500;
    await act(async () => dom.happyDOM.waitUntilComplete());
    glassScroller.dispatchEvent(new Event('scroll'));
    const clip = rows.style.clipPath;
    expect(clip).not.toBe('');
    expect(showsRowAt(clip, 100)).toBe(true);
    expect(showsRowAt(clip, 900)).toBe(true);
    expect(showsRowAt(clip, 510)).toBe(false);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});
