import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { OpenCode } from '@opencode/client';
import { installDom } from '@/components/chat/engine/native/testing/dom';
import { runNextTask } from '@/lib/timing/runNextTask';
import type { Session } from '@/lib/opencode/model';
import type { ChatMessageEntry } from '../lib/turns/types';
import type { SupersededTurns } from '../lib/turns/timelineRows';
import type { RenderEntry } from './types';

const dom = installDom(() => new Promise<Response>(() => {}));
const { SyncProvider } = await import('@/sync/sync-context');
const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
const { markSessionViewed } = await import('@/sync/notification-store');
const { setActiveSession } = await import('@/sync/viewed-sessions');
const { getRuntimeKey, switchRuntimeEndpoint } = await import('@/lib/runtime-switch');
const { projectTurnRecords } = await import('../lib/turns/projectTurnRecords');
const { buildTimelineRows } = await import('../lib/turns/timelineRows');
const { findUnreadReplyRow } = await import('../lib/turns/unreadReply');
const { useSupersededTurns } = await import('./useSupersededTurns');
afterAll(() => dom.restore());

const sdk = OpenCode.make({ baseUrl: 'http://unread.test', fetch: () => new Promise<Response>(() => undefined) });
let root: Root;
let focused = true;
let chat = '';
let count = 0;

const setTimes = (time: Partial<Session['time']>) => {
    const current = useGlobalSessionsStore.getState().entityById.get(chat);
    useGlobalSessionsStore.getState().upsertSession({
        id: chat, directory: '/repo', projectID: 'project', title: chat, cost: 0,
        tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
        ...current,
        time: { created: 1, updated: 1, ...current?.time, ...time },
    });
};

beforeEach(() => {
    chat = `ses_${count += 1}`;
    focused = true;
    document.hasFocus = () => focused;
    setTimes({});
    root = createRoot(document.createElement('div'));
});
afterEach(async () => {
    await act(async () => root.unmount());
    setActiveSession('', '');
    useGlobalSessionsStore.getState().resetForRuntimeSwitch();
});

/** One prompt per reply; the reply `reply-N` ends at the given time, or still runs when it is null. */
const entriesOf = (ends: (number | null)[]): RenderEntry[] => {
    const messages = ends.flatMap((completed, index): ChatMessageEntry[] => {
        const created = (completed ?? 9000) - 5;
        return [
            { info: { id: `prompt-${index + 1}`, sessionID: chat, role: 'user', time: { created } }, parts: [] },
            {
                info: {
                    id: `reply-${index + 1}`, sessionID: chat, role: 'assistant', agent: 'build', providerID: 'mock', modelID: 'mock',
                    ...(completed === null ? { time: { created: created + 1 } } : { finish: 'stop', time: { created: created + 1, completed } }),
                },
                parts: [{ id: `text-${index + 1}`, sessionID: chat, messageID: `reply-${index + 1}`, type: 'text', text: 'Reply' }],
            },
        ];
    });
    const { turns } = projectTurnRecords(messages);
    return turns.map((turn, index) => ({ kind: 'turn', key: `turn:${turn.turnId}`, turn, isLastTurn: index === turns.length - 1 }));
};

/** Which message each render of the chat would open at. */
let landings: (string | null)[] = [];
const landing = (entries: RenderEntry[], superseded: SupersededTurns, working: boolean) => findUnreadReplyRow(entries, buildTimelineRows(entries, {
    isTurnHeld: () => false, working, superseded, expandedTurns: new Map(), showReasoningTraces: false, keepNotes: false,
}, []), superseded.unreadSince, working)?.messageId ?? null;

const Chat = ({ entries, working }: { entries: RenderEntry[]; working: boolean }) => {
    landings.push(landing(entries, useSupersededTurns(chat, '/repo', entries), working));
    return null;
};
const draw = async (entries: RenderEntry[] | null, working = true) => {
    await act(async () => root.render(<SyncProvider sdk={sdk} directory="/repo">{entries ? <Chat entries={entries} working={working} /> : null}</SyncProvider>));
};
const open = async (entries: RenderEntry[], working = true) => {
    landings = [];
    markSessionViewed(chat);
    setActiveSession('/repo', chat);
    await draw(entries, working);
    return [...new Set(landings)];
};
const leave = async () => {
    setActiveSession('/repo', 'ses_other');
    await draw(null);
    await act(() => new Promise<void>((resolve) => { runNextTask(resolve); }));
};

test('a chat whose finished replies were seen while its run goes on has nothing unread on return', async () => {
    const entries = entriesOf([100, 200, null]);
    expect(await open(entries)).toEqual(['reply-1']);
    await leave();
    expect(await open(entries)).toEqual([null]);
});

test('a reply that ended while the reader was away is the only unread one, also once the run is over', async () => {
    await open(entriesOf([100, 200, null]));
    await leave();
    expect(await open(entriesOf([100, 200, 300, null]))).toEqual(['reply-3']);
    await leave();
    setTimes({ idle: 401 });
    expect(await open(entriesOf([100, 200, 300, 400]), false)).toEqual(['reply-4']);
});

test('replies shown in a chat that is mounted but not on screen stay unread', async () => {
    const entries = entriesOf([100, 200, null]);
    await draw(entries);
    await leave();
    expect(await open(entries)).toEqual(['reply-1']);
});

test('a chat mounted before it comes on screen counts its replies as seen from then on', async () => {
    const entries = entriesOf([100, 200, null]);
    await draw(entries);
    setActiveSession('/repo', chat);
    markSessionViewed(chat);
    await leave();
    expect(await open(entries)).toEqual([null]);
});

test('a reply that ends while the window is in the background stays unread', async () => {
    await open(entriesOf([100, null]));
    focused = false;
    await act(async () => { window.dispatchEvent(new Event('blur')); });
    await draw(entriesOf([100, 200, null]));
    await leave();
    focused = true;
    expect(await open(entriesOf([100, 200, null]))).toEqual(['reply-2']);
});

test('replies shown before the session list has loaded count as seen once it has', async () => {
    const entries = entriesOf([100, 200, null]);
    useGlobalSessionsStore.getState().resetForRuntimeSwitch();
    await open(entries);
    await act(async () => { setTimes({}); });
    await leave();
    expect(await open(entries)).toEqual([null]);
});

test('a view reported while the window is in the background leaves a new reply unread', async () => {
    await open(entriesOf([100, null]));
    focused = false;
    await act(async () => { window.dispatchEvent(new Event('blur')); });
    await draw(entriesOf([100, 200, null]));
    markSessionViewed(chat);
    await leave();
    focused = true;
    expect(await open(entriesOf([100, 200, null]))).toEqual(['reply-2']);
});

test('what was seen is kept per server', async () => {
    const entries = entriesOf([100, 200, null]);
    const home = getRuntimeKey();
    await open(entries);
    await leave();
    switchRuntimeEndpoint({ apiBaseUrl: 'http://second.test', runtimeKey: 'second' });
    setTimes({});
    expect(await open(entries)).toEqual(['reply-1']);
    await leave();
    switchRuntimeEndpoint({ apiBaseUrl: '', runtimeKey: home });
    setTimes({});
    expect(await open(entries)).toEqual([null]);
});
