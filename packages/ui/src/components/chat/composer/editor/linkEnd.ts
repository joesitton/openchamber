import { EditorState, StateEffect, StateField, type Extension, type Transaction } from '@codemirror/state';

export const markLinkEnd = StateEffect.define<number>();

const PUNCTUATION_ONLY = /^[\]}.,;:!?]*$/;
const JOINS_LINK = /^(?:[^\s\])}.,;:!?]|[\]}.,;:!?]+[^\s<>()"'`\]}.,;:!?])/;

/** Where the link ends after the change and what stands between it and the caret. A change to text before the link moves its end. */
const textAfterLink = (transaction: Transaction, position: number): { position: number; text: string } | null => {
    const { empty, head } = transaction.newSelection.main;
    const moved = transaction.changes.mapPos(position, -1);
    if (!empty || head < moved) return null;
    let linkChanged = false;
    transaction.changes.iterChangedRanges((from, to) => {
        if (from < position && to >= position) linkChanged = true;
    });
    return linkChanged ? null : { position: moved, text: transaction.newDoc.sliceString(moved, head) };
};

const linkEndField = StateField.define<number | null>({
    create: () => null,
    update: (position, transaction) => {
        for (const effect of transaction.effects) {
            if (effect.is(markLinkEnd)) return effect.value;
        }
        if (position === null) return null;
        const typed = textAfterLink(transaction, position);
        return typed !== null && PUNCTUATION_ONLY.test(typed.text) ? typed.position : null;
    },
});

export const linkEndSeparator: Extension = [
    linkEndField,
    EditorState.transactionFilter.of((transaction) => {
        const position = transaction.startState.field(linkEndField);
        if (position === null || !transaction.docChanged || !transaction.isUserEvent('input')) return transaction;
        const typed = textAfterLink(transaction, position);
        return typed !== null && JOINS_LINK.test(typed.text)
            ? [transaction, { changes: { from: typed.position, insert: ' ' }, sequential: true }]
            : transaction;
    }),
];
