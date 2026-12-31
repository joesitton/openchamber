import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';
import type { Message } from '@/lib/opencode/model';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';

const browser = new Window({ url: 'http://localhost', settings: { device: { prefersReducedMotion: 'reduce' } } });
for (const [key, value] of Object.entries({
  window: browser, document: browser.document, navigator: browser.navigator, localStorage: browser.localStorage,
  customElements: browser.customElements, CustomEvent: browser.CustomEvent, Event: browser.Event, Element: browser.Element, HTMLElement: browser.HTMLElement, Node: browser.Node,
  KeyboardEvent: browser.KeyboardEvent, PointerEvent: browser.PointerEvent, MouseEvent: browser.MouseEvent, FocusEvent: browser.FocusEvent,
  MutationObserver: browser.MutationObserver, ResizeObserver: browser.ResizeObserver, getComputedStyle: browser.getComputedStyle.bind(browser),
  requestAnimationFrame: browser.requestAnimationFrame.bind(browser), cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
  IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, key, { value, configurable: true });
globalThis.fetch = Object.assign(async (input: RequestInfo | URL) => (
  Response.json(String(input instanceof Request ? input.url : input).includes('/session-todos/') ? { state: 'off', revision: 0 } : { data: [] })
), { preconnect: () => undefined });

const { I18nProvider } = await import('@/lib/i18n');
const { ThemeSystemProvider } = await import('@/contexts/ThemeSystemContext');
const { useUIStore } = await import('@/stores/useUIStore');
const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
const { useGlobalSessionStatusStore } = await import('@/sync/global-session-status');
const { useSessionLiveWorkStore } = await import('@/sync/session-live-work');
const { useSessionUIStore } = await import('@/sync/session-ui-store');
const { opencodeClient } = await import('@/lib/opencode/client');
const { homeExitOfClick } = await import('@/lib/home/homeChatExit');
const { runNextTask } = await import('@/lib/timing/runNextTask');
const { openSession } = await import('@/lib/router/openSessionFromRoute');
const { useSessionTodosStore } = await import('@/stores/useSessionTodosStore');
const { useHomeViewStore } = await import('@/stores/useHomeViewStore');
const { useChatViewOption } = await import('@/components/chat/chatViewOptions');
const { ChatViewPill } = await import('@/components/chat/components/ChatViewPill');
const { shortcutRegistry } = await import('@/lib/shortcuts/registry');
const { HomeView } = await import('./HomeView');
// The chat itself needs a server and has its own tests. Home owns which session it shows and when it goes away.
const FakeChat = ({ pinnedSession }: { pinnedSession: { sessionId: string } }) => (
  <>
    <p>chat of {pinnedSession.sessionId}</p>
    <button type="button" data-test-file-link onClick={() => useUIStore.getState().openContextFile('/repo', '/repo/a.ts')}>a.ts</button>
  </>
);
const FakeTranscript = ({ sessionId }: { sessionId: string }) => (
  <div data-test-transcript={sessionId} data-all-steps={useChatViewOption('expandAllSteps')}>
    <p>conversation of {sessionId}</p>
    <button type="button">copy</button>
    <button type="button" data-test-file-link onClick={() => useUIStore.getState().openContextFile('/repo', '/repo/a.ts')}>a.ts</button>
  </div>
);
const FakeComposer = () => <div data-home-box><input data-test-box /></div>;
type Session = ReturnType<typeof useGlobalSessionsStore.getState>['activeSessions'][number];

let root: Root;
const page = () => document.querySelector<HTMLElement>('[data-home-page]');
const item = (kind: 'list' | 'card', id: string) => document.querySelector<HTMLElement>(`[data-home-item="${kind}"][data-home-id="${id}"]`);
const chat = () => document.querySelector<HTMLElement>('[data-home-chat]');
const smallCard = (id: string) => item('card', id)?.closest<HTMLElement>('.home-card') ?? null;
const lit = () => [...document.querySelectorAll<HTMLElement>('[data-lit]')].map((entry) => `${entry.dataset.homeItem ?? 'card'}:${entry.dataset.homeId}`);
const nextFrame = () => new Promise<number>((resolve) => { requestAnimationFrame(resolve); });
// The dialog opens, closes and moves focus on animation frames.
const settle = () => act(async () => {
  await nextFrame();
  await nextFrame();
  await nextFrame();
});
const press = async (key: string, init: KeyboardEventInit = {}) => {
  await act(async () => { (document.activeElement ?? page())?.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true, ...init })); });
  await settle();
};
const click = async (target: HTMLElement | null) => {
  await act(async () => target?.click());
  await settle();
};
const point = (target: HTMLElement | null, type: 'pointerover' | 'pointermove', movementX: number) => act(async () => {
  target?.dispatchEvent(Object.defineProperty(new PointerEvent(type, { bubbles: true }), 'movementX', { value: movementX }));
});
const over = async (target: HTMLElement | null) => {
  await point(target, 'pointerover', 1);
  await point(target, 'pointermove', 1);
};

const session = (id: string, title: string): Session => ({
  id, title, projectID: 'p', directory: '/repo', cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, time: { created: 1, updated: Date.now() - 60_000 },
});

const reply = (sessionID: string, text: string): Awaited<ReturnType<typeof opencodeClient.getSessionMessages>> => ({
  items: text ? [{
    // SAFETY: Home reads only the role, the time and the text of a message.
    info: { id: 'msg', sessionID, role: 'assistant', time: { created: 1 } } as Message,
    parts: [{ id: 'part', sessionID, messageID: 'msg', type: 'text', text }],
  }] : [],
  cursor: {},
});

beforeEach(async () => {
  spyOn(opencodeClient, 'getSessionMessages').mockImplementation(async (id) => reply(id, id === 'ses_two' ? 'All done.\n\nShould I **push** it?' : ''));
  const sessions = [session('ses_one', 'Fix the login loop'), session('ses_two', 'Tidy the docs')];
  useGlobalSessionsStore.setState({ activeSessions: sessions, entityById: new Map(sessions.map((entry) => [entry.id, entry])), hasLoaded: true });
  useGlobalSessionStatusStore.setState({ activeSessionIds: new Set(['ses_one']) });
  useSessionLiveWorkStore.setState({ tools: new Map() });
  useSessionTodosStore.setState({ entries: {} });
  useHomeViewStore.setState({ level: 'overview', recentHours: 2, chatViews: {} });
  useUIStore.setState({ contextPanelByDirectory: {} });
  useUIStore.setState({ isHomeOpen: true });
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<I18nProvider><ThemeSystemProvider><HomeView Chat={FakeChat} Transcript={FakeTranscript} Composer={FakeComposer} /></ThemeSystemProvider></I18nProvider>));
  await settle();
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  mock.restore();
  useUIStore.setState({ isHomeOpen: false });
});

test('a card shows its project and the last thing the agent said, and what it does until that is read', async () => {
  expect(smallCard('ses_one')?.textContent).toContain('Working');
  expect(smallCard('ses_one')?.textContent).toContain('repo');
  expect(smallCard('ses_two')?.textContent).toContain('Finished');
  expect(smallCard('ses_two')?.textContent).toContain('Should I push it?');
  await act(async () => useSessionLiveWorkStore.setState({
    tools: new Map([['ses_one', { running: [{ partID: 'part', name: 'edit', path: '/repo/src/login.ts' }], ended: [{ partID: 'before', name: 'read', path: '/repo/src/session.ts' }] }]]),
  }));
  const work = smallCard('ses_one')?.textContent ?? '';
  expect(work).toContain('login.ts');
  expect(work.indexOf('session.ts')).toBeGreaterThan(-1);
  expect(work.indexOf('session.ts')).toBeLessThan(work.indexOf('login.ts'));
});

const pressButton = (label: string) => click([...document.querySelectorAll<HTMLElement>('[role="group"] button')].find((button) => button.textContent === label) ?? null);
const showCards = () => pressButton('Cards');
const showFinishedInRecent = async () => {
  await act(async () => useGlobalSessionStatusStore.setState({ activeSessionIds: new Set() }));
  await pressButton('Recent');
};

test('a finished session not read yet carries the check disc in Recent, as in the sidebar', async () => {
  const base = session('ses_two', 'Tidy the docs');
  const finished = { ...base, time: { ...base.time, idle: base.time.updated } };
  await act(async () => useGlobalSessionsStore.setState({ activeSessions: [finished], entityById: new Map([['ses_two', finished]]) }));
  await showFinishedInRecent();
  const mark = item('list', 'ses_two')?.querySelector('svg[role="img"]');
  expect(mark?.querySelector('use')?.getAttribute('href')).toBe('#oc-status-unread');
  expect(mark?.getAttribute('aria-label')).toBeTruthy();
});

test('a card and a row both open the chat of their session inside Home', async () => {
  await showFinishedInRecent();
  await click(item('card', 'ses_one'));
  expect(chat()?.textContent).toContain('chat of ses_one');
  expect(item('list', 'ses_one')?.getAttribute('aria-current')).toBe('true');
  await click(item('list', 'ses_two'));
  expect(chat()?.textContent).toContain('chat of ses_two');
  expect(useUIStore.getState().isHomeOpen).toBe(true);
});

test('Activity tells what was asked and finished in every followed session, also beside Cards', async () => {
  const asked = {
    // SAFETY: Home reads only the role, the time and the text of a message.
    info: { id: 'msg_1', sessionID: 'ses_two', role: 'user', time: { created: 1_000 } } as Message,
    parts: [{ id: 'part_1', sessionID: 'ses_two', messageID: 'msg_1', type: 'text' as const, text: 'Please tidy the docs' }],
  };
  const answered = {
    // SAFETY: Home reads only the role, the time, the finish and the text of a message.
    info: { id: 'msg_2', sessionID: 'ses_two', role: 'assistant', finish: 'stop', time: { created: 2_000, completed: 61_000 } } as Message,
    parts: [{ id: 'part_2', sessionID: 'ses_two', messageID: 'msg_2', type: 'text' as const, text: 'The docs are tidy.' }],
  };
  spyOn(opencodeClient, 'getSessionMessages').mockImplementation(async (id) => ({ items: id === 'ses_two' ? [answered, asked] : [], cursor: {} }));
  await act(async () => useUIStore.getState().setHomeOpen(false));
  await settle();
  useHomeViewStore.setState({ level: 'cards' });
  await act(async () => useUIStore.getState().setHomeOpen(true));
  await settle();
  const events = [...document.querySelectorAll<HTMLElement>('[data-home-event]')];
  expect(events.map((event) => event.dataset.homeEvent)).toEqual(['finished', 'you']);
  expect(events[0]?.textContent).toContain('The docs are tidy.');
  expect(events[1]?.textContent).toContain('Please tidy the docs');
  await click(events[0] ?? null);
  expect(chat()?.textContent).toContain('chat of ses_two');
});

test('a card whose messages could not be read says so and no longer looks like it is loading', async () => {
  spyOn(opencodeClient, 'getSessionMessages').mockImplementation(async () => { throw new Error('offline'); });
  await act(async () => useUIStore.getState().setHomeOpen(false));
  await settle();
  await act(async () => useUIStore.getState().setHomeOpen(true));
  await settle();
  expect(smallCard('ses_two')?.textContent).toContain('Could not load the last messages.');
  expect(smallCard('ses_two')?.querySelector('[data-slot="skeleton"]')).toBeNull();
});

test('with every session older than the Recent range, Activity still tells what happened and Recent offers the next range', async () => {
  const answered = {
    // SAFETY: Home reads only the role, the time, the finish and the text of a message.
    info: { id: 'msg_2', sessionID: 'ses_two', role: 'assistant', finish: 'stop', time: { created: 2_000, completed: 61_000 } } as Message,
    parts: [{ id: 'part_2', sessionID: 'ses_two', messageID: 'msg_2', type: 'text' as const, text: 'The docs are tidy.' }],
  };
  const asked = {
    // SAFETY: Home reads only the role, the time and the text of a message.
    info: { id: 'msg_1', sessionID: 'ses_two', role: 'user', time: { created: 1_000 } } as Message,
    parts: [{ id: 'part_1', sessionID: 'ses_two', messageID: 'msg_1', type: 'text' as const, text: 'Please tidy the docs' }],
  };
  spyOn(opencodeClient, 'getSessionMessages').mockImplementation(async (id) => ({ items: id === 'ses_two' ? [answered, asked] : [], cursor: {} }));
  const old = [session('ses_one', 'Fix the login loop'), session('ses_two', 'Tidy the docs')]
    .map((entry) => ({ ...entry, time: { created: 1, updated: Date.now() - 5 * 60 * 60_000 } }));
  await act(async () => useUIStore.getState().setHomeOpen(false));
  await settle();
  await act(async () => {
    useGlobalSessionStatusStore.setState({ activeSessionIds: new Set() });
    useGlobalSessionsStore.setState({ activeSessions: old, entityById: new Map(old.map((entry) => [entry.id, entry])) });
    useUIStore.getState().setHomeOpen(true);
  });
  await settle();
  expect(item('card', 'ses_two')).toBeNull();
  expect([...document.querySelectorAll<HTMLElement>('[data-home-event]')].map((event) => event.textContent).join()).toContain('The docs are tidy.');
  await click([...document.querySelectorAll<HTMLElement>('button')].find((button) => button.textContent === 'Last 8 hours') ?? null);
  expect(item('card', 'ses_two')?.textContent).toContain('Tidy the docs');
});

test('Escape and a click beside the chat go back to the cards, and Escape goes from Cards to Overview and no further', async () => {
  await click(item('card', 'ses_one'));
  await press('Escape');
  expect(chat()).toBeNull();
  expect(document.activeElement).toBe(item('card', 'ses_one'));
  await click(item('card', 'ses_one'));
  const backdrop = document.querySelector<HTMLElement>('[data-home-backdrop]');
  await act(async () => { backdrop?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  await click(backdrop);
  expect(chat()).toBeNull();
  await act(async () => useHomeViewStore.getState().setLevel('cards'));
  await press('Escape');
  expect(useHomeViewStore.getState().level).toBe('overview');
  await press('Escape');
  expect(useUIStore.getState().isHomeOpen).toBe(true);
});

test('a text selection that ends beside the chat keeps it open', async () => {
  await click(item('card', 'ses_one'));
  await act(async () => { chat()?.querySelector('p')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  // The browser sends the click to the element that holds both ends of the drag.
  await click(document.querySelector<HTMLElement>('[data-home-backdrop]'));
  expect(chat()?.textContent).toContain('chat of ses_one');
});

test('a panel an agent opens right after a click in the chat leaves Home open', async () => {
  await click(item('card', 'ses_one'));
  await click(chat()?.querySelector('p') ?? null);
  await act(() => new Promise<void>((resolve) => { runNextTask(resolve); }));
  await act(async () => useUIStore.getState().openContextPanelTab('/repo', { mode: 'terminal' }));
  expect(useUIStore.getState().isHomeOpen).toBe(true);
});

test('a panel that opens later than its click closes Home once its opener says so', async () => {
  const opened: Array<string | null> = [];
  useSessionUIStore.setState({ setCurrentSession: (id) => { opened.push(id); } });
  await click(item('card', 'ses_one'));
  const leaveHome = homeExitOfClick();
  await act(async () => leaveHome());
  expect(opened).toEqual(['ses_one']);
  expect(useUIStore.getState().isHomeOpen).toBe(false);
});

test('a panel that opens after the user went on to another chat leaves Home open', async () => {
  const opened: Array<string | null> = [];
  useSessionUIStore.setState({ setCurrentSession: (id) => { opened.push(id); } });
  await click(item('card', 'ses_one'));
  const leaveHome = homeExitOfClick();
  await press('Escape');
  await act(async () => leaveHome());
  await click(item('card', 'ses_two'));
  await act(async () => leaveHome());
  expect(opened).toEqual([]);
  expect(chat()?.textContent).toContain('chat of ses_two');
});

test('a card keeps the message of the user however many steps the agent took since', async () => {
  const step = (index: number) => ({
    // SAFETY: Home reads only the role, the time and the text of a message.
    info: { id: `msg_${index}`, sessionID: 'ses_new', role: 'assistant', time: { created: index } } as Message, parts: [],
  });
  const asked = {
    // SAFETY: Home reads only the role, the time and the text of a message.
    info: { id: 'msg_1', sessionID: 'ses_new', role: 'user', time: { created: 1 } } as Message,
    parts: [{ id: 'part', sessionID: 'ses_new', messageID: 'msg_1', type: 'text' as const, text: 'Please fix the login redirect' }],
  };
  spyOn(opencodeClient, 'getSessionMessages').mockImplementation(async (_id, options) => (
    options?.cursor ? { items: [step(2), asked], cursor: {} } : { items: [step(4), step(3)], cursor: { next: 'older' } }
  ));
  const busy = session('ses_new', 'Login');
  await act(async () => {
    useGlobalSessionsStore.setState({ activeSessions: [busy], entityById: new Map([[busy.id, busy]]) });
    useGlobalSessionStatusStore.setState({ activeSessionIds: new Set(['ses_new']) });
  });
  await settle();
  expect(smallCard('ses_new')?.textContent).toContain('Please fix the login redirect');
});

test('the chat opens in the main chat with its button, or when a click in it opens a side panel', async () => {
  const opened: Array<string | null> = [];
  useSessionUIStore.setState({ setCurrentSession: (id) => { opened.push(id); } });
  await click(item('card', 'ses_one'));
  await click(document.querySelector<HTMLElement>('[data-home-chat] [aria-label="Open in main chat"]'));
  expect(opened).toEqual(['ses_one']);
  expect(useUIStore.getState().isHomeOpen).toBe(false);

  await act(async () => useUIStore.getState().setHomeOpen(true));
  await settle();
  expect(chat()).toBeNull();
  await click(item('card', 'ses_two'));
  await act(async () => useUIStore.getState().openContextPanelTab('/repo', { mode: 'terminal' }));
  expect(useUIStore.getState().isHomeOpen).toBe(true);
  await click(document.querySelector<HTMLElement>('[data-test-file-link]'));
  expect(opened).toEqual(['ses_one', 'ses_two']);
  expect(useUIStore.getState().isHomeOpen).toBe(false);
});

test('a card shows the to-do item under way and how far the list is', async () => {
  await act(async () => useSessionTodosStore.setState({ entries: { ses_one: {
    directory: '/repo', state: 'ready', revision: 1, failures: 0,
    todos: [{ content: 'Read the code', status: 'completed' }, { content: 'Fix the redirect', status: 'in_progress' }],
  } } }));
  expect(smallCard('ses_one')?.textContent).toContain('Fix the redirect');
  expect(smallCard('ses_one')?.querySelector('.session-card-plan-toggle')?.textContent).toBe('2/2');
  expect([...smallCard('ses_one')?.querySelectorAll<HTMLElement>('[data-step]') ?? []].map((step) => step.dataset.step)).toEqual(['done', 'current']);
});

test('Tab on a card with a plan goes on to its plan and leaves the view, and the arrows there still move by card', async () => {
  await act(async () => useSessionTodosStore.setState({ entries: { ses_one: {
    directory: '/repo', state: 'ready', revision: 1, failures: 0,
    todos: [{ content: 'Read the code', status: 'completed' }, { content: 'Fix the redirect', status: 'in_progress' }],
  } } }));
  item('card', 'ses_one')?.focus();
  await press('Tab');
  expect(useHomeViewStore.getState().level).toBe('overview');
  smallCard('ses_one')?.querySelector<HTMLElement>('.session-card-plan-toggle')?.focus();
  await press('ArrowRight');
  expect(document.activeElement).toBe(item('card', 'ses_two'));
  await press('Tab');
  expect(useHomeViewStore.getState().level).toBe('cards');
});

const conversation = (id: string) => document.querySelector<HTMLElement>(`[data-test-transcript="${id}"]`);

test('Cards shows the conversation of each busy session, then of those that finished lately, and stays chosen', async () => {
  await showCards();
  expect([...document.querySelectorAll<HTMLElement>('.home-wide')].map((card) => card.dataset.homeId)).toEqual(['ses_one', 'ses_two']);
  expect(conversation('ses_one')).not.toBeNull();
  expect(conversation('ses_two')).not.toBeNull();
  await act(async () => useUIStore.getState().setHomeOpen(false));
  await act(async () => useUIStore.getState().setHomeOpen(true));
  await settle();
  expect(conversation('ses_one')).not.toBeNull();
});

test('Tab goes between Overview and Cards, but not from the message box or an opened chat', async () => {
  await press('Tab');
  expect(conversation('ses_one')).not.toBeNull();
  await press('Tab');
  expect(conversation('ses_one')).toBeNull();
  document.querySelector<HTMLElement>('[data-test-box]')?.focus();
  await press('Tab');
  expect(useHomeViewStore.getState().level).toBe('overview');
  await click(item('card', 'ses_one'));
  await press('Tab');
  expect(useHomeViewStore.getState().level).toBe('overview');
  expect(chat()).not.toBeNull();
});

test('with nobody busy, Cards shows the sessions that finished lately', async () => {
  await act(async () => useGlobalSessionStatusStore.setState({ activeSessionIds: new Set() }));
  await showCards();
  expect(conversation('ses_one')).not.toBeNull();
  expect(conversation('ses_two')).not.toBeNull();
});

test('a click in a card opens its chat, and a click on a control in it does not', async () => {
  await showCards();
  await click(conversation('ses_one')?.querySelector('button') ?? null);
  expect(chat()).toBeNull();
  await click(conversation('ses_one')?.querySelector('p') ?? null);
  expect(chat()?.textContent).toContain('chat of ses_one');
  await press('Escape');
  expect(document.activeElement).toBe(item('card', 'ses_one'));
});

test('a file opened from a card leaves Home for the chat of that card', async () => {
  const opened: Array<string | null> = [];
  useSessionUIStore.setState({ setCurrentSession: (id) => { opened.push(id); } });
  await showCards();
  await click(conversation('ses_one')?.querySelector('[data-test-file-link]') ?? null);
  expect(opened).toEqual(['ses_one']);
  expect(useUIStore.getState().isHomeOpen).toBe(false);
});

test('a late panel of a card still leaves Home after its session record was replaced', async () => {
  const opened: Array<string | null> = [];
  useSessionUIStore.setState({ setCurrentSession: (id) => { opened.push(id); } });
  await showCards();
  await click(conversation('ses_one')?.querySelector('button') ?? null);
  const leaveHome = homeExitOfClick();
  const renamed = session('ses_one', 'Fix the login loop for good');
  await act(async () => useGlobalSessionsStore.setState({ activeSessions: [renamed], entityById: new Map([[renamed.id, renamed]]) }));
  await act(async () => leaveHome());
  expect(opened).toEqual(['ses_one']);
});

test('arrow keys on a control inside a card stay with that control', async () => {
  await showFinishedInRecent();
  await showCards();
  const control = conversation('ses_one')?.querySelector('button');
  control?.focus();
  await press('ArrowDown');
  expect(document.activeElement).toBe(control ?? null);
  const menu = document.querySelector<HTMLElement>('.home-wide [aria-haspopup]');
  menu?.focus();
  await press('ArrowRight');
  expect(document.activeElement).toBe(menu);
  item('card', 'ses_one')?.focus();
  await press('ArrowLeft');
  expect(document.activeElement).toBe(item('list', 'ses_one'));
});

test('the live edits shortcut in Home changes the opened session and never the main chat beneath', async () => {
  useUIStore.setState({ openEditsWhileWorking: 'off', lastOpenEditsMode: 'always' });
  const beneath = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => beneath.render(<I18nProvider><ThemeSystemProvider><ChatViewPill hidden={false} belowWorkStatusButton={false} belowNavigator={false} /></ThemeSystemProvider></I18nProvider>));
  const pressShortcut = () => act(async () => {
    shortcutRegistry.getAll('toggle_live_edits').some((handler) => handler(new KeyboardEvent('keydown')) !== false);
  });
  await pressShortcut();
  expect(useUIStore.getState().openEditsWhileWorking).toBe('off');
  await click(item('card', 'ses_one'));
  await pressShortcut();
  expect(useHomeViewStore.getState().chatViews.ses_one?.openEditsWhileWorking).toBe('always');
  expect(useUIStore.getState().openEditsWhileWorking).toBe('off');
  await act(async () => useUIStore.getState().setHomeOpen(false));
  await settle();
  await pressShortcut();
  expect(useUIStore.getState().openEditsWhileWorking).toBe('always');
  await act(async () => beneath.unmount());
});

test('the options of a card change that card and not the main chat', async () => {
  useUIStore.setState({ expandAllSteps: false });
  await showCards();
  expect(conversation('ses_one')?.dataset.allSteps).toBe('false');
  await act(async () => useHomeViewStore.getState().changeChatView('ses_one', { expandAllSteps: true }));
  expect(conversation('ses_one')?.dataset.allSteps).toBe('true');
  await act(async () => useHomeViewStore.getState().changeChatView('ses_two', { stickyUserHeader: false }));
  expect(conversation('ses_one')?.dataset.allSteps).toBe('true');
  expect(useUIStore.getState().expandAllSteps).toBe(false);
});

test('Recent says so when nothing finished in the chosen time', async () => {
  const old = { ...session('ses_old', 'Old work'), time: { created: 1, updated: Date.now() - 3 * 60 * 60 * 1000 } };
  await act(async () => useGlobalSessionsStore.setState({ activeSessions: [old], entityById: new Map([[old.id, old]]) }));
  expect(item('card', 'ses_old')).toBeNull();
  expect(page()?.textContent).toContain('No sessions finished in this time');
  await act(async () => useHomeViewStore.getState().setRecentHours(8));
  expect(item('card', 'ses_old')).not.toBeNull();
});

test('the close button leaves the page beneath open', async () => {
  useUIStore.setState({ isArchivePageOpen: true });
  await click(document.querySelector<HTMLElement>('[aria-label="Back to chat"]'));
  expect(useUIStore.getState().isHomeOpen).toBe(false);
  expect(useUIStore.getState().isArchivePageOpen).toBe(true);
  useUIStore.setState({ isArchivePageOpen: false });
});

test('pointing at a card lights that card alone, and a row in the panel lights no card', async () => {
  await showFinishedInRecent();
  await over(item('list', 'ses_one'));
  expect(lit()).toEqual([]);
  await over(page());
  expect(lit()).toEqual([]);
  await press('ArrowUp');
  expect(lit()).toEqual([]);
  await over(item('card', 'ses_one'));
  expect(document.activeElement).toBe(page());
  expect(lit()).toEqual(['card:ses_one']);
});

test('a tap lights no card, where it would stay lit after the finger has gone', async () => {
  await showFinishedInRecent();
  await act(async () => { item('card', 'ses_one')?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'touch' })); });
  expect(lit()).toEqual([]);
  await over(item('card', 'ses_one'));
  expect(lit()).toEqual(['card:ses_one']);
});

test('a row that scrolls under a resting mouse does not take over from the keyboard', async () => {
  await showFinishedInRecent();
  await press('ArrowDown');
  await point(item('list', 'ses_two'), 'pointerover', 0);
  await point(item('list', 'ses_two'), 'pointermove', 0);
  expect(document.activeElement).toBe(item('list', 'ses_one'));
  expect(lit()).toEqual([]);
});

test('Up and Down move by a row in the card grid', async () => {
  const sessions = Array.from({ length: 5 }, (_, index) => ({ ...session(`ses_${index}`, `Session ${index}`), time: { created: 1, updated: 10 - index } }));
  await act(async () => {
    useGlobalSessionsStore.setState({ activeSessions: sessions, entityById: new Map(sessions.map((entry) => [entry.id, entry])) });
    useGlobalSessionStatusStore.setState({ activeSessionIds: new Set(sessions.map((entry) => entry.id)) });
  });
  const shown: string[] = [];
  sessions.forEach((entry, index) => {
    const card = smallCard(entry.id);
    if (card) Object.defineProperties(card, {
      offsetTop: { value: Math.floor(index / 3) * 200, configurable: true },
      offsetLeft: { value: (index % 3) * 300, configurable: true },
      offsetWidth: { value: 280, configurable: true },
      scrollIntoView: { value: () => { shown.push(entry.id); }, configurable: true },
    });
  });
  await press('ArrowRight');
  expect(document.activeElement).toBe(item('card', 'ses_0'));
  await press('ArrowDown');
  expect(document.activeElement).toBe(item('card', 'ses_3'));
  expect(shown).toEqual(['ses_0', 'ses_3']);
  await press('ArrowUp');
  await press('ArrowRight');
  await press('ArrowRight');
  await press('ArrowDown');
  expect(document.activeElement).toBe(item('card', 'ses_4'));
  await press('ArrowDown');
  expect(document.activeElement).toBe(item('card', 'ses_4'));
});

test('arrows move through the list and across to the card of the same session', async () => {
  await showFinishedInRecent();
  await press('ArrowDown');
  expect(document.activeElement).toBe(item('list', 'ses_one'));
  await press('ArrowRight');
  expect(document.activeElement).toBe(item('card', 'ses_one'));
  await press('ArrowLeft');
  expect(document.activeElement).toBe(item('list', 'ses_one'));
  await press('ArrowDown', { metaKey: true });
  expect(document.activeElement).toBe(item('list', 'ses_one'));
});

test('without sessions the page says so and has no cards', async () => {
  await act(async () => useGlobalSessionsStore.setState({ activeSessions: [], entityById: new Map() }));
  expect(page()?.textContent).toContain('No sessions yet');
  expect(document.querySelector('[data-home-item="card"]')).toBeNull();
});

test('Settings opened over Home closes it', async () => {
  await act(async () => useUIStore.getState().setSettingsDialogOpen(true));
  expect(useUIStore.getState().isHomeOpen).toBe(false);
  await act(async () => useUIStore.getState().setSettingsDialogOpen(false));
});

test('opening the page that is already beneath closes Home', async () => {
  useUIStore.setState({ isArchivePageOpen: true });
  await act(async () => useUIStore.getState().setArchivePageOpen(true));
  expect(useUIStore.getState().isHomeOpen).toBe(false);
  expect(useUIStore.getState().isArchivePageOpen).toBe(true);
  useUIStore.setState({ isArchivePageOpen: false });
});

test('a link to the session that is already open closes Home', async () => {
  useSessionUIStore.setState({ currentSessionId: 'ses_one', currentSessionDirectory: '/repo' });
  await act(async () => { void openSession('ses_one', { directory: '/repo' }); });
  expect(useUIStore.getState().isHomeOpen).toBe(false);
  useSessionUIStore.setState({ currentSessionId: null, currentSessionDirectory: null });
});

test('the shortcut gives focus back after an earlier visit went elsewhere', async () => {
  const field = document.createElement('input');
  document.body.append(field);
  useSessionUIStore.setState({ setCurrentSession: () => undefined });
  await click(item('card', 'ses_two'));
  await click(document.querySelector<HTMLElement>('[data-home-chat] [aria-label="Open in main chat"]'));
  field.focus();
  await act(async () => useUIStore.getState().setHomeOpen(true));
  await settle();
  expect(document.activeElement).toBe(page());
  await act(async () => useUIStore.getState().setHomeOpen(false));
  await settle();
  expect(document.activeElement).toBe(field);
});
