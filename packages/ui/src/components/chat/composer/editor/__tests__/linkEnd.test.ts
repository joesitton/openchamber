import { expect, test } from 'bun:test';
import { EditorState, type TransactionSpec } from '@codemirror/state';
import { linkEndSeparator, markLinkEnd } from '../linkEnd';

const chips = 'see [IMG_1.heic] [shot.png] next';
const caretAfter = (text: string) => chips.indexOf(text) + text.length;

const marked = () => {
    const state = EditorState.create({ doc: chips, extensions: linkEndSeparator });
    const end = caretAfter('[shot.png]');
    return state.update({ selection: { anchor: end }, effects: markLinkEnd.of(end) }).state;
};
const edit = (state: EditorState, spec: TransactionSpec) => state.update({ ...spec, userEvent: 'input.type' }).state;
const type = (state: EditorState, text: string) => [...text].reduce((current, letter) => edit(current, current.replaceSelection(letter)), state);

test('renaming an earlier chip keeps the space for text typed after the last one', () => {
    const from = chips.indexOf('[IMG_1.heic]');
    const renamed = '[IMG_1-converted.jpg]';
    const state = marked();
    const caret = state.selection.main.head + renamed.length - '[IMG_1.heic]'.length;
    const after = edit(state, { changes: { from, to: from + '[IMG_1.heic]'.length, insert: renamed }, selection: { anchor: caret } });

    expect(type(after, 'please').doc.toString()).toBe('see [IMG_1-converted.jpg] [shot.png] please next');
});

test('text typed over a deleted or replaced chip gets no space', () => {
    const from = chips.indexOf('[shot.png]');
    const to = from + '[shot.png]'.length;
    const deleted = edit(marked(), { changes: { from, to }, selection: { anchor: from } });
    const replaced = edit(marked(), { changes: { from, to, insert: 'h' }, selection: { anchor: from + 1 } });

    expect(type(deleted, 'hi').doc.toString()).toBe('see [IMG_1.heic] hi next');
    expect(type(replaced, 'i').doc.toString()).toBe('see [IMG_1.heic] hi next');
});
