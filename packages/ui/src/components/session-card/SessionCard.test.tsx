import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import type { Session } from '@/lib/opencode/model';
import type { SessionCardPull } from '@/lib/sessionCard/pull';
import type { SessionCardState } from '@/lib/sessionCard/state';
import type { SessionWords } from '@/lib/sessionCard/words';
import type { SessionTodo } from '@/stores/useSessionTodosStore';

const browser = new Window({ url: 'http://localhost', settings: { device: { prefersReducedMotion: 'reduce' } } });
for (const [key, value] of Object.entries({
  window: browser, document: browser.document, navigator: browser.navigator, localStorage: browser.localStorage,
  Element: browser.Element, HTMLElement: browser.HTMLElement, Node: browser.Node, Event: browser.Event, CustomEvent: browser.CustomEvent,
  KeyboardEvent: browser.KeyboardEvent,
  MutationObserver: browser.MutationObserver, ResizeObserver: browser.ResizeObserver, getComputedStyle: browser.getComputedStyle.bind(browser),
  requestAnimationFrame: browser.requestAnimationFrame.bind(browser), cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
  IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, key, { value, configurable: true });
globalThis.fetch = Object.assign(async () => Response.json({ context: null }), { preconnect: () => undefined });

const { I18nProvider } = await import('@/lib/i18n');
const { ThemeSystemContext } = await import('@/contexts/theme-system-context');
const { getDefaultTheme } = await import('@/lib/theme/themes');
const { useSessionTodosStore } = await import('@/stores/useSessionTodosStore');
const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
const { useSessionActivityTimingStore } = await import('@/sync/session-activity-timing');
const { useSessionLiveWorkStore } = await import('@/sync/session-live-work');
const { AgentLogo } = await import('@/components/icon/AgentLogo');
const { HomeCard } = await import('@/components/home/HomeCard');
const { SessionCardFoot, SessionCardHead } = await import('./SessionCard');
const { SessionCardBody } = await import('./SessionCardBody');

// SAFETY: the project icon reads only `currentTheme`.
const themeSystem = { currentTheme: getDefaultTheme(false) } as React.ContextType<typeof ThemeSystemContext>;
const HOUR = 60 * 60 * 1000;
const session: Session = {
  id: 'ses', title: 'Fix the login loop', projectID: 'p', directory: '/repo', cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: 1, updated: Date.now() - 2 * HOUR, idle: Date.now() - 2 * HOUR },
};
const words: SessionWords = {
  asked: 'Please fix the login', said: 'It works again.', reply: 'It works again.', replyIsError: false, turnEnded: false,
  totals: { steps: 9, files: 2, additions: 15, deletions: 3 },
  steps: [{ partID: 'a', name: 'read', path: '/repo/older.ts' }, { partID: 'b', name: 'edit', path: '/repo/newer.ts' }],
};
const todos: SessionTodo[] = [{ content: 'Read it', status: 'completed' }, { content: 'Fix the redirect', status: 'in_progress' }, { content: 'Test it', status: 'pending' }];
const states = {
  asks: { look: 'asks', request: 'permission', activity: 'running', unread: false },
  running: { look: 'running', request: null, activity: 'running', unread: false },
  waiting: { look: 'waiting', request: null, activity: 'shell', unread: false },
  unread: { look: 'stopped', request: null, activity: null, unread: true },
  read: { look: 'stopped', request: null, activity: null, unread: false },
  failed: { look: 'failed', request: null, activity: null, unread: true },
} satisfies Record<string, SessionCardState>;

let root: Root;
let host: HTMLElement;
const show = (content: React.ReactNode) => act(async () => root.render(
  <I18nProvider><ThemeSystemContext.Provider value={themeSystem}>{content}</ThemeSystemContext.Provider></I18nProvider>,
));
let opened = 0;
const showCard = (state: SessionCardState, extra: { asked?: string; words?: SessionWords } = { words }) => show(
  <HomeCard card={{ session, state, pull: null }} place="repo" asked={extra.asked ?? null} words={extra.words} lit={false} onOpen={() => { opened += 1; }} />,
);
const toggle = () => host.querySelector<HTMLElement>('.session-card-plan-toggle');
const timeline = () => host.querySelector<HTMLElement>('.session-card-timeline');
const planRows = () => [...timeline()?.querySelectorAll('[data-plan-item]') ?? []]
  .map((row) => [row.getAttribute('data-plan-item'), row.querySelector('use')?.getAttribute('href'), row.textContent]);
const press = (target: HTMLElement | null, key: string) => act(async () => { target?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); });
const showFoot = (state: SessionCardState, pull: SessionCardPull | null = null, trailing: React.ReactNode = null) => show(
  <SessionCardFoot session={session} state={state} pull={pull} totals={words.totals} showsSteps>{trailing}</SessionCardFoot>,
);
const setTodos = (value: SessionTodo[]) => act(async () => useSessionTodosStore.setState({
  entries: { ses: { directory: '/repo', state: 'ready', todos: value, revision: 1, failures: 0 } },
}));
const text = (selector: string) => host.querySelector(selector)?.textContent ?? null;
const icon = () => host.querySelector('.session-card-foot svg use')?.getAttribute('href') ?? null;
const inOrder = (...parts: string[]) => {
  const shown = host.textContent ?? '';
  const places = parts.map((part) => shown.indexOf(part));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((left, right) => left - right));
};

beforeEach(async () => {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  opened = 0;
  useSessionDisplayStore.setState({ animatedActivityIndicators: false });
  useSessionLiveWorkStore.setState({ tools: new Map(), context: new Map([['ses', { state: 'measured', tokens: 50_000 }]]) });
  useSessionActivityTimingStore.setState({ startedAt: new Map([['ses', Date.now() - 65_000]]), settledMs: new Map() });
  await setTodos([]);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

for (const [name, word, mark, time] of [
  ['asks', 'Needs you', '#oc-status-permission', '2h'],
  ['running', 'Working', '#oc-status-working', '1m 5s'],
  ['waiting', 'Waiting', '#oc-status-command', '2h'],
  ['unread', 'Finished', '#oc-status-unread', '2h'],
  ['read', 'Finished', null, '2h'],
  ['failed', 'Failed', '#oc-status-failed', '2h'],
] as const) {
  test(`the footer of a session that is "${name}" shows its icon, its word and its time`, async () => {
    await showFoot(states[name]);
    expect(text('.session-card-state')).toBe(word);
    expect(icon()).toBe(mark);
    expect(text('.session-card-time')).toBe(time);
  });
}

for (const [mark, sign, label] of [
  ['passed', '#oc-check', 'Pull request #42: checks passed'],
  ['running', '#oc-circle', 'Pull request #42: checks running'],
  ['failed', '#oc-close', 'Pull request #42: checks failed'],
  ['conflict', '#oc-alert', 'Pull request #42: merge conflict'],
  [null, undefined, 'Pull request #42'],
] as const) {
  test(`a pull request with the mark "${mark}" shows its number and says what the mark means`, async () => {
    await showFoot(states.read, { provider: 'github', number: 42, mark });
    const pull = host.querySelector(`[aria-label="${label}"]`);
    expect(pull?.textContent).toBe('#42');
    expect([...pull?.querySelectorAll('use') ?? []].map((use) => use.getAttribute('href'))).toEqual(sign ? ['#oc-git-pull-request', sign] : ['#oc-git-pull-request']);
  });
}

test('the footer ends with the line changes, the rarer totals stand before them, and a given control comes last', async () => {
  await showFoot(states.running, { provider: 'github', number: 42, mark: 'passed' }, <button type="button">Stop</button>);
  inOrder('Working', '#42', '9 steps', '2 files', '+15', '−3', 'Stop');
  await showFoot(states.running);
  expect(host.querySelector('[data-pull-mark]')).toBeNull();
  expect(host.textContent?.endsWith('+15 −3')).toBe(true);
});

test('a header takes the icon and the subtitle it is given and keeps the context fill', async () => {
  await show(<SessionCardHead session={session} subtitle="Explore" icon={<i>logo</i>} />);
  inOrder('logo', 'Fix the login loop', 'Explore', '25%');
});

for (const [agent, logo] of [['explore', '#oc-compass-3'], ['review-pr', '#oc-git-pull-request'], ['my-own-agent', '#oc-ai-agent'], ['constructor', '#oc-ai-agent'], [undefined, '#oc-ai-agent']] as const) {
  test(`the logo of the agent "${agent}" is ${logo}`, async () => {
    await show(<AgentLogo agent={agent} />);
    expect(host.querySelector('svg use')?.getAttribute('href')).toBe(logo);
  });
}

test('with a plan the task and its counter come first, then the message of the user, then the last two steps', async () => {
  await setTodos(todos);
  await showCard(states.running);
  inOrder('Fix the redirect', 'Please fix the login', 'older.ts', 'newer.ts', 'Working');
  expect(text('.session-card-plan-toggle')).toBe('2/3');
  expect([...host.querySelectorAll('[data-step]')].map((step) => step.getAttribute('data-step'))).toEqual(['done', 'current', 'todo']);
  expect(host.textContent).not.toContain('It works again.');
});

test('the task line opens the plan inside the card, and the counter or the plan closes it, without opening the chat', async () => {
  await setTodos(todos);
  await showCard(states.running);
  expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
  expect(toggle()?.getAttribute('aria-label')).toBe('Plan, task 2 of 3');
  expect(timeline()?.hasAttribute('inert')).toBe(true);
  await act(async () => toggle()?.click());
  expect(toggle()?.getAttribute('aria-expanded')).toBe('true');
  expect(timeline()?.hasAttribute('inert')).toBe(false);
  expect(planRows()).toEqual([
    ['done', '#oc-checkbox-circle', 'Read it'], ['current', '#oc-record-circle', 'Fix the redirect'], ['todo', '#oc-circle', 'Test it'],
  ]);
  expect(text('.session-card-plan-toggle')).toBe('2/3');
  await act(async () => timeline()?.click());
  expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
  await act(async () => toggle()?.click());
  await act(async () => toggle()?.click());
  expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
  expect(opened).toBe(0);
});

test('the live step stays the same line under the open plan, and a click on it closes the plan', async () => {
  await setTodos(todos);
  await showCard(states.running);
  const step = host.querySelector<HTMLElement>('.session-card-steps');
  await act(async () => toggle()?.click());
  expect(host.querySelectorAll('.session-card-steps').length).toBe(1);
  expect(host.querySelector<HTMLElement>('.session-card-steps')).toBe(step);
  expect(timeline()?.contains(step)).toBe(false);
  await act(async () => step?.click());
  expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
  expect(opened).toBe(0);
  await act(async () => step?.click());
  expect(opened).toBe(1);
});

test('the live step stands last in the body, below what a place adds of its own', async () => {
  await show(<SessionCardBody plan={null} steps={words.steps}><button type="button">Helper</button></SessionCardBody>);
  const now = host.querySelector('.session-card-now');
  expect(now?.firstElementChild?.textContent).toBe('Helper');
  expect(now?.lastElementChild?.classList.contains('session-card-steps')).toBe(true);
});

test('a finished task moves the open plan on in the same rows, and the plan scrolls to the next one', async () => {
  await setTodos(todos);
  await showCard(states.running);
  const scrolled: ScrollToOptions[] = [];
  Object.defineProperty(timeline(), 'scrollTo', { value: (options: ScrollToOptions) => scrolled.push(options), configurable: true });
  const next: SessionTodo[] = [todos[0], { ...todos[1], status: 'completed' }, { ...todos[2], status: 'in_progress' }];
  await setTodos(next);
  expect(scrolled).toEqual([]);
  await setTodos(todos);
  await act(async () => toggle()?.click());
  scrolled.length = 0;
  const rows = [...timeline()?.querySelectorAll('[data-plan-item]') ?? []];
  await setTodos(next);
  expect(planRows()).toEqual([
    ['done', '#oc-checkbox-circle', 'Read it'], ['done', '#oc-checkbox-circle', 'Fix the redirect'], ['current', '#oc-record-circle', 'Test it'],
  ]);
  expect([...timeline()?.querySelectorAll('[data-plan-item]') ?? []].every((row, index) => row === rows[index])).toBe(true);
  expect(scrolled.length).toBe(1);
});

test('the title of the card is the button that opens its chat, beside the one for the plan, and a click anywhere else opens it too', async () => {
  await setTodos(todos);
  await showCard(states.running);
  const title = host.querySelector<HTMLElement>('[data-home-item="card"]');
  expect(title?.tagName).toBe('BUTTON');
  expect(title?.contains(toggle())).toBe(false);
  expect(host.querySelector('[role="button"]')).toBeNull();
  await act(async () => title?.click());
  expect(opened).toBe(1);
  await act(async () => host.querySelector<HTMLElement>('.session-card-prompt')?.click());
  expect(opened).toBe(2);
});

test('Down and Up on the counter scroll the open plan, and do nothing of their own while it is closed', async () => {
  await setTodos(todos);
  await showCard(states.running);
  const scrolled: number[] = [];
  Object.defineProperty(timeline(), 'scrollBy', { value: ({ top }: { top: number }) => scrolled.push(Math.sign(top)), configurable: true });
  Object.defineProperty(timeline()?.querySelector('.session-card-timeline-row'), 'getBoundingClientRect', { value: () => ({ height: 26 }), configurable: true });
  await press(toggle(), 'ArrowDown');
  expect(scrolled).toEqual([]);
  await act(async () => toggle()?.click());
  await press(toggle(), 'ArrowDown');
  await press(toggle(), 'ArrowUp');
  await press(timeline(), 'ArrowDown');
  expect(scrolled).toEqual([1, -1, 1]);
});

test('a closing plan is closed on screen before its motion lets go, and a click mid-motion turns the same motion round', async () => {
  type Move = { playState: string; reversed: number; finished: Promise<void>; end: () => void; reverse: () => void; cancel: () => void };
  const moves: Move[] = [];
  const shownAtCancel: (string | undefined)[] = [];
  Object.defineProperty(browser, 'matchMedia', { value: () => ({ matches: false }), configurable: true });
  Object.defineProperty(browser.HTMLElement.prototype, 'animate', { configurable: true, value: () => {
    let finish: () => void = () => undefined;
    const move: Move = {
      playState: 'running',
      reversed: 0,
      finished: new Promise<void>((resolve) => { finish = resolve; }),
      end: () => { move.playState = 'finished'; finish(); },
      reverse: () => { move.reversed += 1; },
      cancel: () => { shownAtCancel.push(host.querySelector<HTMLElement>('.session-card-body')?.dataset.plan); },
    };
    moves.push(move);
    return move;
  } });
  try {
    await setTodos(todos);
    await showCard(states.running);
    await act(async () => toggle()?.click());
    const opening = [...moves];
    expect(opening.length).toBeGreaterThan(0);
    await act(async () => toggle()?.click());
    expect(moves.length).toBe(opening.length);
    expect(opening.map((move) => move.reversed)).toEqual(opening.map(() => 1));
    expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
    await act(async () => { for (const move of opening) move.end(); });
    expect(shownAtCancel).toEqual(opening.map(() => 'closed'));
  } finally {
    Reflect.deleteProperty(browser, 'matchMedia');
    Reflect.deleteProperty(browser.HTMLElement.prototype, 'animate');
  }
});

test('the open plan gives way when the session stops, and a session that asks keeps its question under it', async () => {
  await setTodos(todos);
  await showCard(states.asks, { words, asked: 'Run rm -rf build?' });
  await act(async () => toggle()?.click());
  expect(toggle()?.getAttribute('aria-expanded')).toBe('true');
  expect(text('.session-card-question')).toBe('Run rm -rf build?');
  expect(host.querySelector('.session-card-question use')?.getAttribute('href')).toBe('#oc-status-permission');
  expect(timeline()?.textContent).not.toContain('newer.ts');
  await showCard(states.unread);
  expect(toggle()).toBeNull();
  expect(host.querySelector('.session-card-body')?.hasAttribute('data-plan')).toBe(false);
  inOrder('Please fix the login', 'It works again.');
  await showCard(states.running);
  expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
  expect(timeline()?.hasAttribute('inert')).toBe(true);
});

test('without a plan the message of the user comes first under a plain line', async () => {
  await showCard(states.running);
  expect(host.querySelector('.session-card-plan')?.childElementCount).toBe(0);
  expect(host.querySelector('.session-card-now')?.firstElementChild?.textContent).toBe('Please fix the login');
  expect(toggle()).toBeNull();
  inOrder('Please fix the login', 'older.ts', 'newer.ts');
});

test('a live call moves the steps up by one', async () => {
  await showCard(states.running);
  await act(async () => useSessionLiveWorkStore.setState({ tools: new Map([['ses', { running: [{ partID: 'c', name: 'shell', path: null, title: 'Run the tests' }], ended: [] }]]) }));
  inOrder('newer.ts', 'Run the tests');
  expect(host.textContent).not.toContain('older.ts');
});

test('a turn that has just begun does not show the steps of the one before it', async () => {
  await showCard(states.running, { words: { ...words, turnEnded: true } });
  expect(host.textContent).not.toContain('newer.ts');
});

test('a finished session shows the reply instead of its steps, and a failed one its error', async () => {
  await setTodos(todos);
  await showCard(states.unread);
  inOrder('Please fix the login', 'It works again.', 'Finished');
  expect(host.textContent).not.toContain('newer.ts');
  expect(host.textContent).not.toContain('Fix the redirect');
  await showCard(states.failed, { words: { ...words, reply: 'Rate limited', replyIsError: true } });
  inOrder('Please fix the login', 'Rate limited', 'Failed');
});

test('a small card that asks leaves out its steps and keeps the task and the message above the question', async () => {
  await setTodos(todos);
  await showCard(states.asks, { words, asked: 'Run rm -rf build?' });
  inOrder('Fix the redirect', 'Please fix the login', 'Run rm -rf build?', 'Needs you');
  expect(host.textContent).not.toContain('newer.ts');
  await showCard(states.running);
  expect(host.querySelector('.session-card-question')).toBeNull();
});

test('while its messages load a card shows its corners and skeleton lines', async () => {
  await showCard(states.running, {});
  inOrder('Fix the login loop', 'repo', '25%', 'Working');
  expect(host.querySelectorAll('.session-card-body [data-slot="skeleton"]').length).toBeGreaterThan(0);
});
