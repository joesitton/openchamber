import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { plugin } from 'bun';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDom } from '@/components/chat/engine/native/testing/dom';

// The app ships this hook through React Compiler, which caches module reads that plain source repeats.
const webRequire = createRequire(new URL('../../../../../web/package.json', import.meta.url));
let compiled = '';
plugin({
    name: 'react-compiler',
    setup(build) {
        build.onLoad({ filter: /\/useOpenEditTurns\.ts$/ }, ({ path }) => {
            compiled = webRequire('@babel/core').transformSync(readFileSync(path, 'utf8'), {
                filename: path, babelrc: false, configFile: false,
                parserOpts: { plugins: ['typescript'] },
                plugins: [webRequire.resolve('babel-plugin-react-compiler')],
            }).code;
            return { contents: compiled, loader: 'ts' };
        });
    },
});
const { useOpenEditTurns } = await import('./useOpenEditTurns');
test('the hook under test went through React Compiler', () => {
    expect(compiled).toContain('react/compiler-runtime');
});

const dom = installDom();
afterAll(() => dom.restore());

let root: Root;
let open: ReadonlySet<string> | undefined;

type Mode = Parameters<typeof useOpenEditTurns>[0];

const Chat = ({ mode, wide, running, latest }: { mode: Mode; wide: boolean; running?: string; latest?: string }) => {
    open = useOpenEditTurns(mode, wide, running, latest);
    return null;
};
const showIn = (mode: Mode, wide: boolean, running?: string, latest?: string) => act(async () => root.render(<Chat mode={mode} wide={wide} running={running} latest={latest} />));
const show = (enabled: boolean, running?: string) => showIn(enabled ? 'always' : 'off', true, running);

beforeEach(() => { root = createRoot(document.createElement('div')); });
afterEach(async () => { await act(async () => root.unmount()); });

test('a turn that starts in a chat already on screen opens its edits', async () => {
    await show(true);
    expect(open?.has('started-later')).toBe(false);
    await show(true, 'started-later');
    expect(open?.has('started-later')).toBe(true);
    await show(true, 'started-next');
    expect(open?.has('started-next')).toBe(true);
});

test('a turn seen running stays open after it ends and after the chat is left', async () => {
    await show(true, 'first');
    await show(true);
    expect(open?.has('first')).toBe(true);
    await show(true, 'second');
    expect(open?.has('first')).toBe(true);

    await act(async () => root.unmount());
    root = createRoot(document.createElement('div'));
    await show(true);
    expect(open?.has('second')).toBe(true);
    expect(open?.has('never-watched')).toBe(false);
});

test('Auto closes edits while the chat is narrow and opens them again when it widens', async () => {
    await showIn('auto', true, 'wide-first');
    expect(open?.has('wide-first')).toBe(true);
    await showIn('auto', false, 'wide-first');
    expect(open).toBeUndefined();
    await showIn('auto', true, 'wide-first');
    expect(open?.has('wide-first')).toBe(true);
});

test('a turn that ran only while the chat was narrow opens when it widens', async () => {
    await showIn('auto', false, 'narrow-only');
    expect(open).toBeUndefined();
    await showIn('auto', false);
    await showIn('auto', true);
    expect(open?.has('narrow-only')).toBe(true);
});

test('Always opens edits in a narrow chat', async () => {
    await showIn('always', false, 'narrow-always');
    expect(open?.has('narrow-always')).toBe(true);
});

test('with the setting off nothing opens, and turns before the latest are not opened later', async () => {
    await show(false, 'unwatched');
    expect(open).toBeUndefined();
    await showIn('off', true, undefined, 'after-unwatched');
    await showIn('always', true, undefined, 'after-unwatched');
    expect(open?.has('unwatched')).toBe(false);
});

test('switching on opens the latest turn, also when it has ended', async () => {
    await showIn('off', true, undefined, 'ended');
    await showIn('auto', true, undefined, 'ended');
    expect(open?.has('ended')).toBe(true);
    await showIn('off', true, undefined, 'ended');
    expect(open).toBeUndefined();
    await showIn('always', true, undefined, 'ended');
    expect(open?.has('ended')).toBe(true);
});

test('opening a chat with the setting already on leaves its latest turn closed', async () => {
    await showIn('always', true, undefined, 'loaded');
    expect(open?.has('loaded')).toBe(false);
    await showIn('auto', true, undefined, 'loaded');
    expect(open?.has('loaded')).toBe(false);
});
