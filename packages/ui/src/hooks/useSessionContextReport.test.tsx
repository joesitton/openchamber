import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import type { SessionContextReport } from '@/lib/opencode/session-context-report';
import { switchRuntimeEndpoint } from '@/lib/runtime-switch';
import { notifyServerConnect } from '@/sync/server-connect';
import { useSessionContextReport } from './useSessionContextReport';

const report = (promptTokens: number): SessionContextReport => ({ promptTokens, replyTokens: 0, compactionTrigger: null, modelKey: null, categories: [], requests: [], allRequests: true });

const reads: Array<{ sessionId: string; resolve: (report: SessionContextReport) => void; reject: (error: Error) => void }> = [];
const read = (_directory: string, sessionId: string) => new Promise<SessionContextReport>((resolve, reject) => {
  reads.push({ sessionId, resolve, reject });
});

const dom = new Window({ url: 'http://session-context.test' });
const originals = new Map<string, PropertyDescriptor | undefined>();
let root: Root;

beforeAll(() => {
  for (const [name, value] of Object.entries({
    window: dom, document: dom.document, navigator: dom.navigator,
    HTMLElement: dom.HTMLElement, Element: dom.Element, Node: dom.Node, Event: dom.Event, CustomEvent: dom.CustomEvent, IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  root = createRoot(document.createElement('div'));
});

afterAll(async () => {
  await act(async () => root.unmount());
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

beforeEach(() => {
  jest.useFakeTimers();
  reads.length = 0;
});

afterEach(() => { jest.useRealTimers(); });

type Seen = { prompt: number | null; failed: boolean };
const seen: Record<string, Seen> = {};
let retry: () => void = () => undefined;

const Probe: React.FC<{ name: string; sessionId: string; version: string | null; epoch?: string; sending?: boolean; visible?: boolean }> = ({ name, sessionId, version, epoch = '', sending = false, visible = true }) => {
  const result = useSessionContextReport({ sessionId, directory: '/repo', version, epoch, sending, visible, read });
  retry = result.retry;
  seen[name] = { prompt: result.report?.promptTokens ?? null, failed: result.failed };
  return null;
};

const render = (node: React.ReactNode) => act(async () => root.render(node));
const settle = () => act(async () => { jest.advanceTimersByTime(350); });
const answer = (index: number, promptTokens: number) => act(async () => reads[index].resolve(report(promptTokens)));

test('the panel and the card share one read, and both show it', async () => {
  await render(<><Probe name="panel" sessionId="shared" version="msg_1" /><Probe name="card" sessionId="shared" version="msg_1" /></>);
  expect(reads).toHaveLength(1);
  await answer(0, 100);
  expect(seen.panel).toEqual({ prompt: 100, failed: false });
  expect(seen.card).toEqual({ prompt: 100, failed: false });
});

test('a new reply reads again and keeps the last report on screen meanwhile', async () => {
  await render(<Probe name="panel" sessionId="replies" version="msg_1" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="replies" version="msg_2" />);
  await settle();
  expect(reads).toHaveLength(2);
  expect(seen.panel).toEqual({ prompt: 100, failed: false });
  await answer(1, 200);
  expect(seen.panel).toEqual({ prompt: 200, failed: false });
});

test('replies in quick succession read once, for the last of them', async () => {
  await render(<Probe name="panel" sessionId="burst" version="msg_1" />);
  await answer(0, 100);
  for (const version of ['msg_2', 'msg_3', 'msg_4']) await render(<Probe name="panel" sessionId="burst" version={version} />);
  await settle();
  expect(reads).toHaveLength(2);
  // Background requests run two at a time, so an unanswered one would hold up the next test.
  await answer(1, 200);
  expect(seen.panel).toEqual({ prompt: 200, failed: false });
});

test('an older answer that arrives late does not replace the newer one', async () => {
  await render(<Probe name="panel" sessionId="late" version="msg_1" />);
  await render(<Probe name="panel" sessionId="late" version="msg_2" />);
  await settle();
  await answer(1, 200);
  await answer(0, 100);
  expect(seen.panel).toEqual({ prompt: 200, failed: false });
});

test('a session never shows the report of another one', async () => {
  await render(<Probe name="panel" sessionId="first" version="msg_1" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="second" version="msg_1" />);
  expect(seen.panel).toEqual({ prompt: null, failed: false });
  await answer(1, 200);
  expect(seen.panel).toEqual({ prompt: 200, failed: false });
});

test('a failed read says so, keeps the last report and can be retried', async () => {
  await render(<Probe name="panel" sessionId="failing" version="msg_1" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="failing" version="msg_2" />);
  await settle();
  await act(async () => reads[1].reject(new Error('offline')));
  expect(seen.panel).toEqual({ prompt: 100, failed: true });
  await act(async () => retry());
  await settle();
  await answer(2, 200);
  expect(seen.panel).toEqual({ prompt: 200, failed: false });
});

test('a compaction hides the sizes from before it until the new ones arrive, also when that read fails', async () => {
  await render(<Probe name="panel" sessionId="compacting" version="msg_1" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="compacting" version="summary" epoch="summary" />);
  expect(seen.panel).toEqual({ prompt: null, failed: false });
  await settle();
  await act(async () => reads[1].reject(new Error('offline')));
  expect(seen.panel).toEqual({ prompt: null, failed: true });
  await render(<Probe name="panel" sessionId="compacting" version="msg_2" epoch="summary" />);
  await settle();
  await answer(2, 200);
  expect(seen.panel).toEqual({ prompt: 200, failed: false });
});

test('loading the history that holds an old compaction keeps the report', async () => {
  await render(<Probe name="panel" sessionId="history" version="msg_9" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="history" version="msg_9" epoch="summary" />);
  await settle();
  expect(seen.panel).toEqual({ prompt: 100, failed: false });
  expect(reads).toHaveLength(1);
});

test('rewinding past a compaction hides the report from after it, also when the new read fails', async () => {
  await render(<Probe name="panel" sessionId="uncompacted" version="msg_9" epoch="summary" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="uncompacted" version="msg_1" />);
  expect(seen.panel).toEqual({ prompt: null, failed: false });
  await settle();
  await act(async () => reads[1].reject(new Error('offline')));
  expect(seen.panel).toEqual({ prompt: null, failed: true });
});

test('a compaction found in older history counts for the report already on screen', async () => {
  await render(<Probe name="panel" sessionId="found-reply" version="msg_9" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="found-reply" version="msg_9" epoch="summary" />);
  await render(<Probe name="panel" sessionId="found-reply" version="msg_10" epoch="summary" />);
  expect(seen.panel).toEqual({ prompt: 100, failed: false });
  await render(<Probe name="panel" sessionId="found-reply" version="msg_1" />);
  expect(seen.panel).toEqual({ prompt: null, failed: false });
});

test('a prompt sent after a rewind is read only once the server has it', async () => {
  await render(<Probe name="panel" sessionId="slow-rewind" version="msg_9" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="slow-rewind" version="msg_1" sending />);
  await settle();
  await settle();
  expect(reads).toHaveLength(1);
  await render(<Probe name="panel" sessionId="slow-rewind" version="msg_1" />);
  await settle();
  await answer(1, 200);
  expect(seen.panel).toEqual({ prompt: 200, failed: false });
});

test('rewinding to the start leaves nothing of the deleted conversation', async () => {
  await render(<Probe name="panel" sessionId="rewound" version="msg_1" />);
  await answer(0, 100);
  await render(<Probe name="panel" sessionId="rewound" version={null} />);
  expect(seen.panel).toEqual({ prompt: null, failed: false });
});

test('a failed read is repeated once the server is back, and when the reader returns', async () => {
  await render(<Probe name="card" sessionId="outage" version="msg_1" />);
  await act(async () => reads[0].reject(new Error('offline')));
  await settle();
  expect(reads).toHaveLength(1);
  await act(async () => notifyServerConnect());
  await settle();
  expect(reads).toHaveLength(2);
  await act(async () => reads[1].reject(new Error('offline')));
  await render(null);
  await render(<Probe name="card" sessionId="outage" version="msg_1" />);
  await settle();
  await answer(2, 200);
  expect(seen.card).toEqual({ prompt: 200, failed: false });
});

test('a read dropped by switching servers and back is repeated', async () => {
  const home = { apiBaseUrl: 'https://a.test', runtimeKey: 'a' };
  await act(async () => switchRuntimeEndpoint(home));
  await render(<Probe name="panel" sessionId="switched" version="msg_1" />);
  const first = reads.length - 1;
  await act(async () => switchRuntimeEndpoint({ apiBaseUrl: 'https://b.test', runtimeKey: 'b' }));
  await act(async () => switchRuntimeEndpoint(home));
  await settle();
  await answer(first, 100);
  await settle();
  await answer(reads.length - 1, 200);
  expect(seen.panel).toEqual({ prompt: 200, failed: false });
});

test('nothing is read while hidden or before the first reply', async () => {
  await render(<><Probe name="hidden" sessionId="idle" version="msg_1" visible={false} /><Probe name="new" sessionId="idle" version={null} /></>);
  await settle();
  expect(reads).toHaveLength(0);
});
