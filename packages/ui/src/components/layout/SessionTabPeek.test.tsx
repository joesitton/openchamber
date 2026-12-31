import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import type { PermissionRequest, Session } from '@/lib/opencode/model';
import type { SyncSystem } from '@/sync/sync-runtime-context';

const browser = new Window({ url: 'http://localhost' });
for (const [key, value] of Object.entries({
  window: browser, document: browser.document, navigator: browser.navigator, localStorage: browser.localStorage,
  Element: browser.Element, HTMLElement: browser.HTMLElement, Node: browser.Node, Event: browser.Event, CustomEvent: browser.CustomEvent,
  MouseEvent: browser.MouseEvent, PointerEvent: browser.PointerEvent, KeyboardEvent: browser.KeyboardEvent, FocusEvent: browser.FocusEvent,
  MutationObserver: browser.MutationObserver, ResizeObserver: browser.ResizeObserver, DOMRect: browser.DOMRect, getComputedStyle: browser.getComputedStyle.bind(browser),
  matchMedia: browser.matchMedia.bind(browser), requestAnimationFrame: browser.requestAnimationFrame.bind(browser), cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
  IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
let requested: string[] = [];
const TODOS = [{ content: 'Read it', status: 'completed' }, { content: 'Fix the redirect', status: 'in_progress' }];
let todos = TODOS;
globalThis.fetch = Object.assign(async (input: RequestInfo | URL) => {
  const { pathname } = new URL(input instanceof Request ? input.url : String(input), 'http://localhost');
  requested.push(pathname);
  if (pathname.includes('/session-todos/')) return Response.json({ state: 'ready', revision: 1, todos });
  if (pathname.includes('/magic-context/')) return Response.json({ context: { limit: 100_000, trims: [] } });
  return Response.json({ data: [], cursor: {} });
}, { preconnect: () => undefined });

const { I18nProvider } = await import('@/lib/i18n');
const { ThemeSystemContext } = await import('@/contexts/theme-system-context');
const { getDefaultTheme } = await import('@/lib/theme/themes');
const { useSessionTabPeek } = await import('@/hooks/useSessionTabPeek');
const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
const { useSessionTodosStore } = await import('@/stores/useSessionTodosStore');
const { useUIStore } = await import('@/stores/useUIStore');
const { ChildStoreManager } = await import('@/sync/child-store');
const { useGlobalBlockingRequestsStore } = await import('@/sync/global-blocking-requests');
const { useGlobalSessionStatusStore } = await import('@/sync/global-session-status');
const { useSessionLiveWorkStore } = await import('@/sync/session-live-work');
const { SessionMessageLoader } = await import('@/sync/session-message-loader');
const { SyncContext, SyncRuntimeContext } = await import('@/sync/sync-runtime-context');
const { SessionTabHover, SessionTabPeek } = await import('./SessionTabPeek');
await import('./SessionTabPeekBody');

const base: Session = {
  id: 'ses', title: 'Fix the login loop', projectID: 'p', directory: '/repo', cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, time: { created: 1, updated: 2, idle: 2, viewed: 2 },
};
const message = (role: 'user' | 'assistant', created: number, parts: Array<{ text: string } | { path: string }>): ChatMessageEntry => {
  const id = `msg_${created}`;
  const shared = { id, sessionID: 'ses', time: { created } };
  return {
    info: role === 'user' ? { ...shared, role } : { ...shared, role, agent: 'build', providerID: 'fake', modelID: 'demo' },
    parts: parts.map((part, index) => {
      const partBase = { id: `${id}_${index}`, sessionID: 'ses', messageID: id };
      if ('text' in part) return { ...partBase, type: 'text', text: part.text };
      const metadata = { files: [{ file: part.path, additions: 4, deletions: 1 }] };
      return { ...partBase, type: 'tool', tool: 'edit', callID: partBase.id, state: { status: 'completed', input: { path: part.path }, output: '', metadata, time: { start: 1, end: 2 } } };
    }),
  };
};
const HISTORY = [
  message('assistant', 2, [{ path: '/repo/first.ts' }, { path: '/repo/second.ts' }, { text: 'It works again.' }]),
  message('user', 1, [{ text: 'Please fix the login' }]),
];
let history = HISTORY;

// SAFETY: the tab's project icon reads only `currentTheme`.
const themeSystem = { currentTheme: getDefaultTheme(false) } as React.ContextType<typeof ThemeSystemContext>;
const SHORTCUT = 'Ctrl+7';

let root: Root;
let host: HTMLElement;
const Strip = ({ session }: { session: Session }) => {
  const peek = useSessionTabPeek();
  return (
    <>
      <SessionTabHover peek={peek} sessionId="ses" title={session.title ?? ''} shortcut={SHORTCUT} side="bottom"><button type="button">tab</button></SessionTabHover>
      {peek ? <SessionTabPeek peek={peek} sessions={[session]} currentSessionId={null} side="bottom" /> : null}
    </>
  );
};
const pass = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const rest = async (session: Session = base, permissions: PermissionRequest[] = []) => {
  useGlobalSessionsStore.setState({ activeSessions: [session], entityById: new Map([[session.id, session]]), hasLoaded: true });
  const childStores = new ChildStoreManager({ seedSessions: () => [] });
  childStores.ensureChild('/repo', { bootstrap: false }).setState({ status: 'complete', session: [session], permission: { ses: permissions } });
  const sync: SyncSystem = {
    childStores, runtimeKey: 'test', directory: '/repo', sdk: OpenCode.make({ baseUrl: 'http://localhost' }),
    messageLoader: new SessionMessageLoader(childStores, { runtimeKey: 'test', sdk: { getSessionMessages: async () => ({ items: history, cursor: {} }) } }),
    currentDirectory: { get: () => '/repo', subscribe: () => () => {} },
  };
  await act(async () => root.render(
    <I18nProvider><ThemeSystemContext.Provider value={themeSystem}><SyncContext.Provider value={sync}><SyncRuntimeContext.Provider value={sync}>
      <Strip session={session} />
    </SyncRuntimeContext.Provider></SyncContext.Provider></ThemeSystemContext.Provider></I18nProvider>,
  ));
  const move = new PointerEvent('pointermove', { bubbles: true });
  Object.defineProperty(move, 'movementX', { value: 1 });
  await act(async () => { host.querySelector('button')?.dispatchEvent(move); });
  await pass(600);
  await pass(100);
};
const preview = () => document.querySelector('[data-session-tab-peek]');
const inOrder = (...parts: string[]) => {
  const shown = preview()?.textContent ?? '';
  const places = parts.map((part) => shown.indexOf(part));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((left, right) => left - right));
};

beforeEach(() => {
  jest.useFakeTimers();
  requested = [];
  todos = TODOS;
  history = HISTORY;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  useUIStore.setState({ sessionTabPeekEnabled: true });
  useSessionTodosStore.setState({ entries: {} });
  useGlobalBlockingRequestsStore.setState({ bySession: new Map() });
  useGlobalSessionStatusStore.setState({ activeSessionIds: new Set() });
  useSessionLiveWorkStore.setState({ tools: new Map(), context: new Map([['ses', { state: 'measured', tokens: 50_000 }]]) });
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  jest.useRealTimers();
});

test('the preview of a finished session shows its last exchange, context and totals, and no shortcut', async () => {
  await rest();
  inOrder('Fix the login loop', 'repo', '25%', 'Please fix the login', 'It works again.', 'Finished', '2 files', '+8');
  expect(preview()?.textContent).not.toContain(SHORTCUT);
  expect(preview()?.textContent).not.toContain('first.ts');
  expect(requested.filter((path) => path.includes('/magic-context/') || path.includes('/session-todos/'))).toEqual([]);
});

test('an unread reply is also just finished, and a failed turn says Failed', async () => {
  await rest({ ...base, time: { ...base.time, idle: 3 } });
  const unread = preview()?.querySelector('.session-card-state');
  expect(unread?.textContent).toBe('Finished');
  expect(unread?.hasAttribute('data-unread')).toBe(true);
  await act(async () => root.render(null));
  await rest({ ...base, outcome: 'failed' });
  expect(preview()?.querySelector('.session-card-state')?.textContent).toBe('Failed');
});

test('the preview of a working session shows its task, message and last two steps, and reads only its to-do list', async () => {
  useGlobalSessionStatusStore.setState({ activeSessionIds: new Set(['ses']) });
  await rest();
  inOrder('Fix the redirect', 'Please fix the login', 'first.ts', 'second.ts', 'Working');
  const plan = preview()?.querySelector<HTMLElement>('.session-card-plan-toggle');
  expect(plan?.textContent).toBe('2/2');
  await act(async () => plan?.click());
  expect(plan?.getAttribute('aria-expanded')).toBe('true');
  await act(async () => { preview()?.querySelector('.session-card-timeline')?.dispatchEvent(new Event('scroll')); });
  expect(preview()?.querySelector('.session-card-plan-toggle')?.getAttribute('aria-expanded')).toBe('true');
  expect(requested.filter((path) => path.includes('/session-todos/'))).toEqual(['/api/session-todos/ses']);
  expect(requested.filter((path) => path.includes('/magic-context/'))).toEqual([]);
});

test('a permission is answered in the strip above the footer, and the steps make room for it', async () => {
  const permissions = [{ id: 'per', sessionID: 'ses', action: 'bash', resources: ['rm -rf build'] }];
  useGlobalSessionStatusStore.setState({ activeSessionIds: new Set(['ses']) });
  useGlobalBlockingRequestsStore.setState({ bySession: new Map([['ses', { directory: '/repo', permissions, forms: [], pages: [] }]]) });
  await rest(base, permissions);
  inOrder('Fix the redirect', 'Please fix the login', 'rm -rf build', 'Allow once', 'Needs you');
  expect(preview()?.querySelector('[data-peek-request="permission"]')?.nextElementSibling?.className).toContain('session-card-foot');
  expect(preview()?.textContent).not.toContain('second.ts');
});

test('a working session that another session prompted is not called empty', async () => {
  const prompted = message('user', 1, [{ text: 'Do the next part' }]);
  history = [{ ...prompted, info: { ...prompted.info, metadata: { openchamber: { promptedBy: { sessionID: 'ses_lead' } } } } }];
  todos = [];
  useGlobalSessionStatusStore.setState({ activeSessionIds: new Set(['ses']) });
  await rest();
  expect(preview()?.textContent).toContain('Working');
  expect(preview()?.textContent).not.toContain('No messages');
});

test('the preview measures the whole window, also once Home has read the trim point of the session', async () => {
  const { useMagicContextTrimLimit } = await import('@/hooks/useMagicContext');
  const HomeReads = () => <output>{useMagicContextTrimLimit('ses', '/repo', true)}</output>;
  await act(async () => root.render(<HomeReads />));
  await pass(10);
  expect(host.querySelector('output')?.textContent).toBe('100000');
  await rest();
  inOrder('Fix the login loop', '25%');
});

test('with previews off the plain tooltip still names the shortcut', async () => {
  useUIStore.setState({ sessionTabPeekEnabled: false });
  await rest();
  expect(preview()).toBeNull();
  const press = new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' });
  await act(async () => { host.querySelector('button')?.dispatchEvent(press); });
  await pass(700);
  const tooltip = document.querySelector('[data-slot="tooltip-content"]')?.textContent;
  expect(tooltip).toContain('Fix the login loop');
  expect(tooltip).toContain(SHORTCUT);
});
