import { expect, test } from 'bun:test';

import { areEditsOpen, nextOpenEditsMode } from './openEdits';

test('edits are open on Always at any width, on Auto only while the chat is wide', () => {
    expect(areEditsOpen('always', false)).toBe(true);
    expect(areEditsOpen('auto', true)).toBe(true);
    expect(areEditsOpen('auto', false)).toBe(false);
    expect(areEditsOpen('off', true)).toBe(false);
});

test('one click closes open edits, and opens closed ones in the mode used last', () => {
    expect(nextOpenEditsMode('always', 'auto', true)).toBe('off');
    expect(nextOpenEditsMode('auto', 'auto', true)).toBe('off');
    expect(nextOpenEditsMode('off', 'auto', true)).toBe('auto');
    expect(nextOpenEditsMode('off', 'always', true)).toBe('always');
});

test('one click opens edits in a narrow chat, where Auto would keep them closed', () => {
    expect(nextOpenEditsMode('auto', 'auto', false)).toBe('always');
    expect(nextOpenEditsMode('off', 'auto', false)).toBe('always');
});

test('every click changes whether edits are open', () => {
    for (const mode of ['off', 'auto', 'always'] as const) {
        for (const last of ['auto', 'always'] as const) {
            for (const wide of [true, false]) {
                expect(areEditsOpen(nextOpenEditsMode(mode, last, wide), wide)).toBe(!areEditsOpen(mode, wide));
            }
        }
    }
});
