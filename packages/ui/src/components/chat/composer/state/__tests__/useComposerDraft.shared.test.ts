import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { installHookTestDom } from '@/components/session/sidebar/test-utils/testDom';
import { readChatDraft, writeChatDraft, type ChatDraftIdentity } from '@/lib/chatDraftPersistence';
import { getDeferredSafeStorage } from '@/stores/utils/safeStorage';
import { createComposerText, type ComposerText } from '../composerText';
import { useComposerDraft, type ComposerDraftControls } from '../useComposerDraft';

const shared: ChatDraftIdentity = { runtimeKey: 'runtime-a', directory: '/repo', sessionId: 'shared' };
const other: ChatDraftIdentity = { ...shared, sessionId: 'other' };
type Box = { text: ComposerText; draft: ComposerDraftControls };
type Boxes = { main: Box; home: Box };

const originalRaf = globalThis.requestAnimationFrame;
let dom: ReturnType<typeof installHookTestDom>;
let root: Root;
const boxes: Partial<Boxes> = {};
const box = (name: keyof Boxes): Box => {
    const found = boxes[name];
    if (!found) throw new Error(`${name} is not mounted`);
    return found;
};

function MessageBox({ name, identity }: { name: keyof Boxes; identity: ChatDraftIdentity }) {
    const [initial] = React.useState(() => readChatDraft(identity));
    const [text] = React.useState(() => createComposerText(initial.text));
    const confirmedMentionsRef = React.useRef(initial.confirmedMentions);
    const [initialDraft] = React.useState({ text: initial.text, identity });
    const draft = useComposerDraft({ text, setMessage: text.set, confirmedMentionsRef, identity, initialDraft });
    boxes[name] = { text, draft };
    return null;
}

const render = ({ main = shared, home = true }: { main?: ChatDraftIdentity; home?: boolean } = {}) => act(() => {
    root.render(React.createElement(React.Fragment, null,
        React.createElement(MessageBox, { key: 'main', name: 'main', identity: main }),
        home ? React.createElement(MessageBox, { key: 'home', name: 'home', identity: shared }) : null,
    ));
});
const type = (name: keyof Boxes, value: string) => act(() => { box(name).text.set(value); });
const leaveWindow = () => act(() => { window.dispatchEvent(new Event('pagehide')); });

beforeEach(() => {
    getDeferredSafeStorage().removeItem('openchamber.chatDrafts.v2');
    writeChatDraft(shared, 'started', []);
    dom = installHookTestDom();
    globalThis.requestAnimationFrame = () => 0;
    root = createRoot(dom.container);
});

afterEach(() => {
    act(() => { root.unmount(); });
    globalThis.requestAnimationFrame = originalRaf;
    dom.restore();
});

test('text typed in one message box is in the other one once the first closes', () => {
    render();
    type('home', 'started and finished');
    render({ home: false });
    expect(box('main').text.get()).toBe('started and finished');
    leaveWindow();
    expect(readChatDraft(shared).text).toBe('started and finished');
});

test('leaving the window does not put the older text of the other message box back', () => {
    render();
    type('home', 'started and finished');
    leaveWindow();
    expect(box('home').text.get()).toBe('started and finished');
    expect(readChatDraft(shared).text).toBe('started and finished');
});

test('a message sent from one message box is gone from the other', () => {
    render();
    act(() => { box('home').draft.clearDraft(shared, 'started'); });
    expect(box('main').text.get()).toBe('');
});

test('a draft with a share link and its key stays the same in both, also once it is sent', () => {
    const keyed = `see https://pages.test/p/${'a'.repeat(22)}#${'k'.repeat(43)}`;
    render();
    type('home', keyed);
    act(() => { box('home').draft.persistNow(shared, keyed); });
    type('home', `${keyed} and reply`);
    act(() => { box('home').draft.persistNow(shared, `${keyed} and reply`); });
    expect(box('main').text.get()).toBe(`${keyed} and reply`);
    act(() => { box('home').draft.clearDraft(shared, `${keyed} and reply`); });
    expect(box('main').text.get()).toBe('');
});

test('a message box keeps what is being typed in it when the other one saves', () => {
    render();
    type('main', 'typing here');
    act(() => { box('home').draft.persistNow(shared, 'saved there'); });
    expect(box('main').text.get()).toBe('typing here');
});

test('coming back to a session shows what was typed for it elsewhere meanwhile', () => {
    render();
    render({ main: other });
    type('home', 'started and finished');
    render({ main: other, home: false });
    render({ home: false });
    expect(box('main').text.get()).toBe('started and finished');
});
