import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createStore } from 'zustand';
import type { ChatViewOptions } from '@/components/chat/chatViewOptions';
import { installDom } from '@/components/chat/engine/native/testing/dom';
import type { MessageViewportAnchor, ViewportAnchorAlignment } from '@/components/chat/lib/scroll/messageViewportAnchor';

const dom = installDom();
afterAll(() => dom.restore());

const { useUIStore } = await import('@/stores/useUIStore');
const { ChatViewOptionsContext } = await import('@/components/chat/chatViewOptions');
const { useViewOptionPlace } = await import('./useViewOptionPlace');

const ROW_HEIGHT = 100;
let root: Root;
let column: HTMLElement;
let scrollNode: HTMLElement;
let aligned: MessageViewportAnchor[];
let taken: number;
let place: ViewportAnchorAlignment;

const showRows = (keys: string[], firstTop: number, sticky?: string) => {
    scrollNode.replaceChildren(...keys.map((key, index) => {
        const carrier = document.createElement('div');
        if (key === sticky) carrier.setAttribute('data-sticky-row', '');
        const row = document.createElement('div');
        row.setAttribute('data-list-row', key);
        const top = key === sticky ? 0 : firstTop + index * ROW_HEIGHT;
        row.getBoundingClientRect = () => new DOMRect(0, top, 500, ROW_HEIGHT);
        carrier.append(row);
        return carrier;
    }));
};

const Column = ({ reading, session = 'one' }: { reading: boolean; session?: string }) => {
    useViewOptionPlace({
        sessionKey: session,
        columnRef: React.useRef(column),
        scrollNode,
        userOwnsScroll: reading,
        takeViewport: () => { taken += 1; },
        messageListRef: {
            current: {
                alignViewportAnchor: (anchor) => { aligned.push(anchor); return place; },
            },
        },
    });
    return null;
};
const show = (reading: boolean, session?: string) => act(async () => root.render(<Column reading={reading} session={session} />));
const setEdits = (mode: 'off' | 'auto' | 'always') => act(async () => useUIStore.getState().setOpenEditsWhileWorking(mode));
const frames = (count: number) => act(async () => {
    for (let frame = 0; frame < count; frame += 1) await new Promise((done) => requestAnimationFrame(done));
});

beforeEach(() => {
    aligned = []; taken = 0; place = 'aligned';
    useUIStore.setState({ openEditsWhileWorking: 'always', expandAllSteps: false, showReasoningTraces: false, keepStepNotes: false });
    column = document.createElement('div');
    scrollNode = document.createElement('div');
    scrollNode.getBoundingClientRect = () => new DOMRect(0, 0, 500, 400);
    column.append(scrollNode);
    document.body.append(column);
    root = createRoot(document.createElement('div'));
});
afterEach(async () => { await act(async () => root.unmount()); column.remove(); });

test('switching live edits back on returns the reader to the line they left', async () => {
    showRows(['prompt', 'edit-1', 'edit-2', 'edit-3'], -130);
    await show(true);
    await setEdits('off');
    expect(aligned).toEqual([]);

    // The edits closed and the short chat put the reader at its end.
    showRows(['prompt', 'answer'], 0);
    await show(false);
    await setEdits('always');
    expect(aligned[0]).toEqual({ messageId: '', rowKey: 'edit-1', offsetTop: -30 });
    expect(taken).toBeGreaterThan(0);
});

test('a list that passes through its end on the way back does not keep the reader there', async () => {
    showRows(['edit-1', 'edit-2'], -30);
    await show(true);
    await setEdits('off');
    showRows(['edit-7', 'edit-8'], -30);
    await setEdits('always');
    await frames(5);
    const takenOnTheWay = taken;
    showRows(['edit-1', 'edit-2'], -30);
    await frames(5);
    expect(taken).toBe(takenOnTheWay + 1);
});

test('the row under a stuck prompt is the line being read', async () => {
    showRows(['prompt', 'edit-1', 'edit-2'], -130, 'prompt');
    await show(true);
    await setEdits('off');
    await setEdits('always');
    expect(aligned[0]?.rowKey).toBe('edit-1');
});

test('a chat with its own options keeps the place when those change, and ignores the app-wide ones', async () => {
    const own = createStore<ChatViewOptions>(() => ({ keepStepNotes: false, expandAllSteps: true, showReasoningTraces: false, openEditsWhileWorking: 'off', stickyUserHeader: true }));
    showRows(['step-1', 'step-2'], -50);
    await act(async () => root.render(<ChatViewOptionsContext.Provider value={own}><Column reading /></ChatViewOptionsContext.Provider>));
    await setEdits('off');
    await setEdits('always');
    expect(aligned).toEqual([]);
    await act(async () => own.setState({ expandAllSteps: false }));
    await act(async () => own.setState({ expandAllSteps: true }));
    expect(aligned[0]?.rowKey).toBe('step-1');
});

test('all steps open keeps the place the same way', async () => {
    useUIStore.setState({ expandAllSteps: true });
    showRows(['step-1', 'step-2'], -50);
    await show(true);
    await act(async () => useUIStore.getState().setExpandAllSteps(false));
    await act(async () => useUIStore.getState().setExpandAllSteps(true));
    expect(aligned[0]?.rowKey).toBe('step-1');
});

test('a reader who moved in between stays where they went', async () => {
    for (const move of [
        () => scrollNode.dispatchEvent(new Event('wheel', { bubbles: true })),
        () => scrollNode.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })),
        () => scrollNode.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'PageUp' })),
    ]) {
        showRows(['edit-1', 'edit-2'], -30);
        await show(true);
        await setEdits('off');
        move();
        aligned = [];
        await setEdits('always');
        expect(aligned).toEqual([]);
    }
});

test('the shortcut and the pill itself do not count as moving', async () => {
    const pill = document.createElement('button');
    pill.setAttribute('data-chat-view-pill', '');
    column.append(pill);
    showRows(['edit-1', 'edit-2'], -30);
    await show(true);
    await setEdits('off');
    pill.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    scrollNode.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'k', metaKey: true }));
    scrollNode.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'd' }));
    await setEdits('always');
    expect(aligned[0]?.rowKey).toBe('edit-1');
});

test('a reader following the end keeps following it', async () => {
    showRows(['edit-1', 'edit-2'], -30);
    await show(false);
    await setEdits('off');
    await setEdits('always');
    expect(aligned).toEqual([]);
    expect(taken).toBe(0);
});

test('a place in one chat is not used in the next', async () => {
    showRows(['edit-1', 'edit-2'], -30);
    await show(true, 'one');
    await setEdits('off');
    await show(true, 'two');
    await setEdits('always');
    expect(aligned).toEqual([]);
});

test('a line that no longer exists leaves the scroll position alone', async () => {
    showRows(['edit-1', 'edit-2'], -30);
    await show(true);
    await setEdits('off');
    place = 'missing';
    await setEdits('always');
    expect(taken).toBe(0);
    expect(aligned.length).toBe(1);
});
