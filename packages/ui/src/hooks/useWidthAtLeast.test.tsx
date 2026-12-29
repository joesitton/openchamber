import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDom } from '@/components/chat/engine/native/testing/dom';
import { useWidthAtLeast } from './useWidthAtLeast';

const dom = installDom();
afterAll(() => dom.restore());

let width = 0;
let resize: () => void = () => {};
class ControlledResizeObserver {
    constructor(callback: () => void) { resize = callback; }
    observe() {}
    unobserve() {}
    disconnect() {}
}
Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, writable: true, value: ControlledResizeObserver });

let root: Root;
let wide: boolean | undefined;
const Box = () => {
    const [ref, isWide] = useWidthAtLeast<HTMLDivElement>(560, 520);
    wide = isWide;
    return <div ref={(node) => {
        if (!node) return;
        node.getBoundingClientRect = () => new DOMRect(0, 0, width, 10);
        return ref(node);
    }} />;
};
const resizeTo = (next: number) => act(async () => { width = next; resize(); });

beforeEach(() => { root = createRoot(document.createElement('div')); });
afterEach(async () => { await act(async () => root.unmount()); });

test('turns wide at the upper limit and narrow only below the lower one', async () => {
    width = 559;
    await act(async () => root.render(<Box />));
    expect(wide).toBe(false);
    await resizeTo(560);
    expect(wide).toBe(true);
    await resizeTo(520);
    expect(wide).toBe(true);
    await resizeTo(519);
    expect(wide).toBe(false);
    await resizeTo(559);
    expect(wide).toBe(false);
});

test('an element hidden after it was wide still counts as wide', async () => {
    width = 700;
    await act(async () => root.render(<Box />));
    await resizeTo(0);
    expect(wide).toBe(true);
    await resizeTo(400);
    expect(wide).toBe(false);
});
