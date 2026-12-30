import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ThemeSystemContext, type ThemeContextValue } from '@/contexts/theme-system-context';
import { I18nProvider } from '@/lib/i18n';
import { getDefaultTheme } from '@/lib/theme/themes';
import { opencodeClient } from '@/lib/opencode/client';
import type { Message, ToolPart } from '@/lib/opencode/model';
import type { ContextCategoryId, ContextItem } from '@/lib/opencode/session-context-report';
import { toast } from '@/components/ui';
import * as panel from '@/lib/contextWindow/panel';
import * as magicContext from '@/lib/magicContext';
import { peekMessageFocus, releaseMessageFocusOutside } from '@/lib/router/messageFocus';
import { ChildStoreManager } from '@/sync/child-store';
import { SessionMessageLoader } from '@/sync/session-message-loader';
import { SyncContext, SyncRuntimeContext, type SyncSystem } from '@/sync/sync-runtime-context';
import type { ContextRow } from './contextComposition';
import { ContextContents } from './ContextContents';
import { ContextEntryList } from './ContextEntryList';
import { ContextTrims } from './ContextTrims';

const theme = getDefaultTheme(true);
const themeContext: ThemeContextValue = {
  currentTheme: theme, availableThemes: [theme], customThemeIds: [], setTheme: () => {}, customThemesLoading: false,
  reloadCustomThemes: async () => {}, importTheme: async () => theme, deleteImportedTheme: async () => {},
  themeMode: 'dark', setThemeMode: () => {},
  lightThemeId: theme.metadata.id, darkThemeId: theme.metadata.id, setLightThemePreference: () => {}, setDarkThemePreference: () => {},
};
const directory = '/context-entry-test';
const sessionId = 'ses_12345678901234567890';
const answer = (id: string): Message => ({ id, sessionID: sessionId, role: 'assistant', time: { created: 1_700_000_000_000 }, agent: 'build', providerID: 'p', modelID: 'm' });
const call = (id: string, messageID: string, output: string): ToolPart => ({
  id, callID: id, sessionID: sessionId, messageID, type: 'tool', tool: 'shell',
  state: { status: 'completed', input: { command: `run ${id}`, description: `Do ${id}` }, output, metadata: {}, time: { start: 1, end: 2 } },
});
const item = (id: string, messageID: string, tokens = 100): ContextItem => ({ id, label: `run ${id}`, tokens, messageID, callID: id });

let browser: Window;
let root: Root;
let container: HTMLElement;
let system: SyncSystem;
let restoreGlobals: () => void;
let load: ReturnType<typeof spyOn<typeof opencodeClient, 'getToolContentMessage'>>;

beforeEach(() => {
  browser = new Window({ url: 'http://localhost' });
  const globals = {
    window: browser, document: browser.document, navigator: browser.navigator,
    HTMLElement: browser.HTMLElement, Element: browser.Element, Node: browser.Node, Event: browser.Event, KeyboardEvent: browser.KeyboardEvent,
    ResizeObserver: browser.ResizeObserver, MutationObserver: browser.MutationObserver,
    localStorage: browser.localStorage, IS_REACT_ACT_ENVIRONMENT: true,
    getComputedStyle: browser.getComputedStyle.bind(browser),
  };
  const originals = Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  restoreGlobals = () => {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  };
  const childStores = new ChildStoreManager({ seedSessions: () => [] });
  system = {
    childStores, runtimeKey: 'context-entry-test', directory,
    sdk: OpenCode.make({ baseUrl: 'http://context-entry.test' }),
    messageLoader: new SessionMessageLoader(childStores, { runtimeKey: 'context-entry-test', sdk: { getSessionMessages: async () => ({ items: [], cursor: {} }) } }),
    currentDirectory: { get: () => directory, subscribe: () => () => {} },
  };
  childStores.ensureChild(directory, { bootstrap: false });
  load = spyOn(opencodeClient, 'getToolContentMessage');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  load.mockRestore();
  system.messageLoader.dispose();
  system.childStores.disposeAll();
  await browser.happyDOM.close();
  restoreGlobals();
});

const flush = async () => {
  for (let round = 0; round < 10; round += 1) await act(async () => { await Promise.resolve(); });
};
const mount = async (node: React.ReactNode) => {
  await act(async () => root.render(
    <SyncRuntimeContext.Provider value={system}>
      <SyncContext.Provider value={system}>
        <I18nProvider>
          <ThemeSystemContext.Provider value={themeContext}>{node}</ThemeSystemContext.Provider>
        </I18nProvider>
      </SyncContext.Provider>
    </SyncRuntimeContext.Provider>,
  ));
  await flush();
};
const ignore = () => {};
const List: React.FC<{ items: ContextItem[]; count: number }> = ({ items, count }) => {
  const [entriesOpen, setEntriesOpen] = React.useState<ReadonlyMap<string, boolean>>(new Map());
  return (
    <ContextEntryList
      row={{ id: 'shell', tokens: 1_000, count, items }} total={2_000} mark="" sessionId={sessionId} directory={directory}
      kind={null} onShowAllKinds={ignore} lit={[]} onHot={ignore}
      entriesOpen={entriesOpen} onToggleEntry={(key) => setEntriesOpen((held) => new Map(held).set(key, held.get(key) !== true))}
    />
  );
};
const render = (items: ContextItem[], count = items.length) => mount(<List items={items} count={count} />);
const rows = () => [...container.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')];
const tile = (name: string) => {
  const found = [...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')]
    .find((entry) => entry.getAttribute('aria-label')?.startsWith(`${name},`) && !entry.closest('[inert]'));
  if (!found) throw new Error(`No block ${name}`);
  return found;
};
const click = async (button: HTMLElement) => {
  await act(async () => button.click());
  await flush();
};
const press = async (label: string) => {
  const button = [...container.querySelectorAll('button')].find((entry) => entry.textContent?.trim() === label);
  if (!button) throw new Error(`No button ${label} in: ${container.textContent}`);
  await act(async () => button.click());
  await flush();
};

test('opening a row loads that message only, shows its output and leads to the chat', async () => {
  load.mockImplementation(async (_session, id) => ({ info: answer(id), parts: [call('other', id, 'not this'), call('a', id, 'the output of a')] }));
  await render([item('a', 'msg_1'), item('b', 'msg_2')]);
  expect(load).not.toHaveBeenCalled();
  await act(async () => rows()[0].click());
  await flush();
  expect(load.mock.calls).toEqual([[sessionId, 'msg_1', directory]]);
  expect(container.textContent).toContain('the output of a');
  expect(container.textContent).not.toContain('not this');
  await press('Go to message');
  expect(peekMessageFocus(sessionId)?.messageId).toBe('msg_1');
});

test('an open row whose message changes waits for the new one, then shows it', async () => {
  load.mockResolvedValueOnce({ info: answer('msg_1'), parts: [call('a', 'msg_1', 'the old output')] });
  await render([item('a', 'msg_1')]);
  await act(async () => rows()[0].click());
  await flush();
  expect(container.textContent).toContain('the old output');
  let arrive = () => {};
  load.mockImplementation((_session, id) => new Promise((resolve) => {
    arrive = () => resolve({ info: answer(id), parts: [call('a', id, 'the new output')] });
  }));
  await render([item('a', 'msg_2')]);
  expect(rows()).toHaveLength(1);
  expect(container.textContent).not.toContain('the old output');
  arrive();
  await flush();
  expect(container.textContent).toContain('the new output');
});

test('from a detached panel, Go to message asks the main window and reports a refusal', async () => {
  load.mockResolvedValue({ info: answer('msg_1'), parts: [call('a', 'msg_1', 'done')] });
  const refused = spyOn(toast, 'error').mockImplementation(() => 'toast');
  const openInOwner = spyOn(panel, 'openSessionInOwner').mockImplementation(async () => { throw new Error('closed'); });
  try {
    releaseMessageFocusOutside(null);
    await render([item('a', 'msg_1')]);
    await act(async () => rows()[0].click());
    await flush();
    await press('Go to message');
    expect(openInOwner.mock.calls).toEqual([[sessionId, { messageId: 'msg_1' }]]);
    expect(peekMessageFocus(sessionId)).toBeNull();
    expect(refused).toHaveBeenCalledTimes(1);
  } finally {
    openInOwner.mockRestore();
    refused.mockRestore();
  }
});

test('categories opened together close one by one', async () => {
  const category = (id: ContextCategoryId, tokens: number) => ({ id, tokens, count: 1, items: [{ id, label: `${id} item`, tokens }] });
  const rowsOf = [category('shell', 10_000), category('skills', 20), category('mcp', 15), category('notices', 10)];
  await mount(<ContextContents composition={{ total: 10_045, estimated: false, rows: rowsOf }} sessionId={sessionId} directory={directory} />);
  const other = [...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')].find((tile) => tile.getAttribute('aria-label')?.startsWith('Other'));
  await act(async () => other?.click());
  const open = () => rows().filter((row) => row.getAttribute('aria-expanded') === 'true');
  expect(open()).toHaveLength(3);
  const [closing, ...staying] = open();
  await act(async () => closing.click());
  expect(open()).toEqual(staying);
});

const contents = (rowsOf: ContextRow[]) => mount(
  <ContextContents composition={{ total: rowsOf.reduce((sum, { tokens }) => sum + tokens, 0), estimated: false, rows: rowsOf }} sessionId={sessionId} directory={directory} />,
);

test('a Shell block splits by kind of command, and a kind narrows the list until Show all', async () => {
  const commands = ['rg one', 'git log', 'ls two'].map((label, index) => ({ ...item(`c${index}`, `msg_${index}`), label }));
  await contents([{ id: 'shell', tokens: 300, count: 3, items: commands }, { id: 'skills', tokens: 100, count: 0, items: [] }]);
  await click(tile('Shell'));
  expect(rows()).toHaveLength(4);
  await click(tile('Git'));
  expect(rows()).toHaveLength(2);
  expect(rows()[1].textContent).toContain('git log');
  await press('Show all');
  expect(rows()).toHaveLength(4);
});

test('a file block opens its row, also one below the first five', async () => {
  load.mockImplementation(async (_session, id) => ({ info: answer(id), parts: [] }));
  const files = Array.from({ length: 8 }, (_, index) => ({ ...item(`f${index}`, `msg_${index}`, 100 - index), label: `/a/${index}.ts`, toolName: 'read' }));
  await contents([{ id: 'files', tokens: 772, count: 8, items: files }]);
  await click(tile('Files'));
  expect(rows()).toHaveLength(6);
  await click(tile('7.ts'));
  expect(rows()).toHaveLength(7);
  expect(rows()[6].getAttribute('aria-expanded')).toBe('true');
  expect(tile('7.ts').getAttribute('aria-pressed')).toBe('true');
});

const LIT = 'bg-interactive-hover/60';
const hover = (element: HTMLElement) => act(async () => {
  element.dispatchEvent(new Event('pointerover', { bubbles: true }));
});

test('inside Other, hovering a block lights its row', async () => {
  const small = (id: ContextCategoryId): ContextRow => ({ id, tokens: 20, count: 1, items: [item(id, `msg_${id}`)] });
  await contents([{ id: 'shell', tokens: 10_000, count: 0, items: [] }, small('skills'), small('mcp'), small('notices')]);
  await click(tile('Other'));
  await hover(tile('Skills'));
  const lit = rows().filter((entry) => entry.classList.contains(LIT));
  expect(lit).toHaveLength(1);
  expect(lit[0].textContent).toContain('Skills');
});

test('a block whose item has no message is no button', async () => {
  await contents([{ id: 'baseline', tokens: 100, count: 2, items: [{ id: 'sys', label: 'Base prompt', tokens: 60 }, { ...item('b', 'msg_1', 40), label: 'With message' }] }]);
  await click(tile('System'));
  expect(tile('With message')).toBeDefined();
  expect(() => tile('Base prompt')).toThrow('No block Base prompt');
});

const trimmed = (summaries: Array<{ title: string; start: number; end: number }>) => {
  const before = Date.now() - 2_000;
  const idAt = (time: number) => `msg_${((BigInt(time) * BigInt(0x1000)) % (BigInt(1) << BigInt(48))).toString(16).padStart(12, '0')}abc`;
  const requests = [300_000, 100_000].map((promptTokens, index) => ({
    id: idAt(before + index * 1_000), promptTokens, addedTokens: 0, cacheReadTokens: 0, category: 'chat' as const,
  }));
  return mount(
    <ContextTrims
      report={{ promptTokens: 100_000, replyTokens: 0, compactionTrigger: null, modelKey: null, categories: [], requests, allRequests: true }}
      context={{ limit: 300_000, trims: [{ messageId: requests[1].id, summaries }] }}
      sessionId={sessionId} directory={directory}
    />,
  );
};

test('Show original loads a long trim in steps, keeps the loaded part when a step fails, and stops at the end', async () => {
  const read = spyOn(magicContext, 'readOriginalMessages').mockImplementation(async (_session, _directory, start) => [{ id: `msg_${start}`, role: 'user', text: `text ${start}` }]);
  try {
    await trimmed([{ title: 'First part', start: 1, end: 120 }, { title: 'Second part', start: 121, end: 250 }]);
    await press('Show original');
    expect(read.mock.calls.map(([, , start, end]) => [start, end])).toEqual([[1, 100]]);
    read.mockRejectedValueOnce(new Error('offline'));
    await press('Show more');
    expect(container.textContent).toContain('text 1');
    await press('Retry');
    await press('Show more');
    expect(read.mock.calls.map(([, , start, end]) => [start, end])).toEqual([[1, 100], [101, 200], [101, 200], [201, 250]]);
    expect(['text 1', 'text 101', 'text 201'].every((text) => container.textContent?.includes(text))).toBe(true);
    expect(container.textContent).not.toContain('Show more');
  } finally {
    read.mockRestore();
  }
});

test('Escape in an opened block returns to all blocks and closes its list', async () => {
  await contents([{ id: 'files', tokens: 100, count: 1, items: [{ ...item('f', 'msg_1'), label: '/a/one.ts' }] }]);
  await click(tile('Files'));
  await act(async () => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  await flush();
  expect(tile('Files').getAttribute('aria-pressed')).toBe('false');
  expect(rows()[0].getAttribute('aria-expanded')).toBe('false');
});

test('a failed load says so and Retry loads it again', async () => {
  load.mockRejectedValueOnce(new Error('offline'));
  await render([item('a', 'msg_1')]);
  await act(async () => rows()[0].click());
  await flush();
  expect(container.querySelector('[role=status]')).not.toBeNull();
  load.mockResolvedValue({ info: answer('msg_1'), parts: [call('a', 'msg_1', 'back again')] });
  await press('Retry');
  expect(container.textContent).toContain('back again');
});

test('shows a few items, then the rest, and says when OpenCode left some out', async () => {
  await render(Array.from({ length: 12 }, (_, index) => item(`i${index}`, `msg_${index}`, 100 - index)), 58);
  expect(rows()).toHaveLength(5);
  expect(container.textContent).toContain('Largest 12 of 58');
  await press('Show 7 more');
  expect(rows()).toHaveLength(12);
});

test('an item without a message is listed but does not open', async () => {
  await render([{ id: 'sys', label: 'Base prompt', tokens: 10 }]);
  expect(container.textContent).toContain('Base prompt');
  expect(rows()).toHaveLength(0);
});
