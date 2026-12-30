import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';

import { composerTailInsetFor, measurePersistentRows, recordComposerSlotHeight, resolveComposerTailInset, settleWorkingTailInset, workingTailInset } from './composerTailInset';

describe('resolveComposerTailInset', () => {
    test('a resting composer reserves its height plus the gap', () => {
        expect(resolveComposerTailInset(120, 120)).toBe(200);
    });

    test('growth within the allowance keeps the transcript end in place', () => {
        expect(resolveComposerTailInset(120, 160)).toBe(200);
        expect(resolveComposerTailInset(120, 208)).toBe(200);
    });

    test('growth past the allowance pushes the end by the excess only', () => {
        expect(resolveComposerTailInset(120, 248)).toBe(240);
    });

    test('a grown composer never lets the buddies standing on it reach the last line', () => {
        const buddies = 53;
        expect(resolveComposerTailInset(120, 120, buddies)).toBe(200);
        expect(resolveComposerTailInset(120, 160, buddies)).toBe(160 + buddies + 20);
        expect(resolveComposerTailInset(120, 208, buddies) - 208).toBe(buddies + 20);
    });

    test('a pill-to-composer swap moves the end by the inset change, not the slot change', () => {
        const pill = 64;
        const expanded = 260;
        const endShift = resolveComposerTailInset(pill, expanded) - resolveComposerTailInset(pill, pill);
        expect(endShift).toBe(expanded - pill - 88);
    });
});

describe('recordComposerSlotHeight', () => {
    test('a read-only banner in the slot never becomes the resting height', () => {
        // SAFETY: the column is only a WeakMap key here, so any object stands in for it.
        const column = {} as HTMLElement;
        expect(recordComposerSlotHeight(column, 128).grown).toBe(false);
        expect(recordComposerSlotHeight(column, 70, false)).toEqual({ tailInset: 208, grown: false });
        // Back in a session with a composer: it is at rest, not grown.
        expect(recordComposerSlotHeight(column, 128)).toEqual({ tailInset: 208, grown: false });
        expect(recordComposerSlotHeight(column, 180).grown).toBe(true);
    });

    test('a read-only banner taller than the default composer, with no composer measured yet, still clears the transcript end', () => {
        // SAFETY: the column is only a WeakMap key here, so any object stands in for it.
        const column = {} as HTMLElement;
        expect(recordComposerSlotHeight(column, 74, false)).toEqual({ tailInset: 208, grown: false });
        expect(recordComposerSlotHeight(column, 300, false)).toEqual({ tailInset: 292, grown: false });
    });

    test('buddies on a grown composer push the end above them', () => {
        // SAFETY: the column is only a WeakMap key here, so any object stands in for it.
        const column = {} as HTMLElement;
        recordComposerSlotHeight(column, 128);
        expect(recordComposerSlotHeight(column, 190, true, 0, 40)).toEqual({ tailInset: 250, grown: true });
    });

    test('a pinned slot taller than the resting composer is grown, without moving the floor', () => {
        // SAFETY: the column is only a WeakMap key here, so any object stands in for it.
        const column = {} as HTMLElement;
        recordComposerSlotHeight(column, 114);
        expect(recordComposerSlotHeight(column, 162, false)).toEqual({ tailInset: 194, grown: true });
        expect(recordComposerSlotHeight(column, 110, false).grown).toBe(false);
        expect(recordComposerSlotHeight(column, 114)).toEqual({ tailInset: 194, grown: false });
    });
});

describe('measurePersistentRows', () => {
    const browser = new Window();
    beforeAll(() => {
        Object.assign(globalThis, {
            document: browser.document, DOMRect: browser.DOMRect, getComputedStyle: browser.getComputedStyle.bind(browser),
        });
    });
    afterAll(() => {
        for (const name of ['document', 'DOMRect', 'getComputedStyle']) Reflect.deleteProperty(globalThis, name);
    });
    const slotWith = (rows: { height: number; margins: string }[]) => {
        const slot = document.createElement('div');
        for (const { height, margins } of rows) {
            const row = document.createElement('div');
            row.setAttribute('data-composer-persistent-rows', '');
            row.style.margin = margins;
            row.getBoundingClientRect = () => new DOMRect(0, 0, 100, height);
            slot.append(row);
        }
        document.body.append(slot);
        return slot;
    };

    test('every persistent row counts, with its margins', () => {
        expect(measurePersistentRows(slotWith([]))).toBe(0);
        expect(measurePersistentRows(slotWith([{ height: 32, margins: '0px' }, { height: 22, margins: '4px 0px -8px' }]))).toBe(50);
        // A hidden composer keeps its rows' margins but takes no room.
        expect(measurePersistentRows(slotWith([{ height: 0, margins: '4px 0px -8px' }]))).toBe(0);
    });

    test('going from a chat without the branch line to one with it does not jump on send', () => {
        // SAFETY: the column is only a WeakMap key here, so any object stands in for it.
        const column = {} as HTMLElement;
        recordComposerSlotHeight(column, 128);
        const line = measurePersistentRows(slotWith([{ height: 22, margins: '4px 0px -8px' }]));
        const { tailInset } = recordComposerSlotHeight(column, 146, true, line);
        expect(workingTailInset(column, tailInset, 146, true)).toBe(226);
        settleWorkingTailInset(column);
        expect(workingTailInset(column, tailInset, 146, true)).toBe(226);
        expect(workingTailInset(column, tailInset, 146, false)).toBe(226);
    });
});

describe('workingTailInset', () => {
    test('a send from a grown composer does not raise the end before the composer shrinks', () => {
        // SAFETY: the column is only a WeakMap key here, so any object stands in for it.
        const column = {} as HTMLElement;
        expect(workingTailInset(column, 200, 260, false)).toBe(200);
        expect(workingTailInset(column, 200, 260, true)).toBe(200);
        expect(workingTailInset(column, 200, 120, true)).toBe(200);
        expect(workingTailInset(column, 200, 160, true)).toBe(240);
    });

    test('after it settles, a composer still grown while working gets the whole gap', () => {
        // SAFETY: the column is only a WeakMap key here, so any object stands in for it.
        const column = {} as HTMLElement;
        expect(workingTailInset(column, 200, 260, true)).toBe(200);
        settleWorkingTailInset(column);
        expect(workingTailInset(column, 200, 260, true)).toBe(340);
    });

    test('a persistent composer strip raises the resting tail inset so sending does not jump after settle', () => {
        // SAFETY: the column is only a WeakMap key here, so any object stands in for it.
        const column = {} as HTMLElement;
        recordComposerSlotHeight(column, 128);
        const idle = recordComposerSlotHeight(column, 160, true, 32);
        expect(idle).toEqual({ tailInset: 240, grown: false });
        expect(workingTailInset(column, idle.tailInset, 160, false)).toBe(240);
        expect(workingTailInset(column, idle.tailInset, 160, true)).toBe(240);
        settleWorkingTailInset(column);
        expect(workingTailInset(column, idle.tailInset, 160, true)).toBe(240);
        // Typing while the persistent strip is visible still uses the growth allowance.
        expect(recordComposerSlotHeight(column, 208, true, 32)).toEqual({ tailInset: 240, grown: true });
        // Mobile morph prediction matches the published tail inset with the persistent strip.
        expect(composerTailInsetFor(column, 208) - composerTailInsetFor(column, 160)).toBe(0);
        // Dropping the persistent strip restores the base resting height.
        expect(recordComposerSlotHeight(column, 128, true, 0)).toEqual({ tailInset: 208, grown: false });
    });
});
