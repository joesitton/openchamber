import { afterEach, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nProvider } from '@/lib/i18n';
import * as magicContext from '@/lib/magicContext';
import type { MagicContext } from '@/lib/magicContext';
import type { Message, Session } from '@/lib/opencode/model';
import * as contextReport from '@/lib/opencode/session-context-report';
import type { ContextCategoryId, SessionContextReport } from '@/lib/opencode/session-context-report';
import { useSessionWarmingStore } from '@/stores/useSessionWarmingStore';
import { useUIStore } from '@/stores/useUIStore';
import { ChildStoreManager } from '@/sync/child-store';
import { SessionMessageLoader } from '@/sync/session-message-loader';
import { SyncContext, SyncRuntimeContext, type SyncSystem } from '@/sync/sync-runtime-context';
import { WorkStatusContextUsageSection } from './WorkStatusContextUsageSection';

const directory = '/context-section-test';
const measured: Message = {
  id: 'answer', sessionID: 'root', role: 'assistant', time: { created: 1 },
  agent: 'build', providerID: 'test', modelID: 'test',
  tokens: { input: 40_000, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
};
const compacted: Message = {
  id: 'compaction', sessionID: 'root', role: 'compaction', time: { created: 2 },
  reason: 'auto', status: 'completed', summary: '',
};
const session: Session = {
  id: 'root', cost: 1.5, projectID: 'project', directory, title: 'root',
  time: { created: 0, updated: 0 },
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
};
const category = (id: ContextCategoryId, tokens: number) => ({ id, tokens, count: 1, items: [] });
const report: SessionContextReport = {
  promptTokens: 40_000, replyTokens: 0, compactionTrigger: null, modelKey: null, requests: [], allRequests: true,
  categories: [category('files', 20_000), category('shell', 10_000), category('skills', 5_000), category('chat', 3_000), category('baseline', 2_000)],
};

let browser: Window;
let root: Root;
let container: HTMLElement;
let system: SyncSystem;
let restoreGlobals: () => void;
let read: ReturnType<typeof spyOn<typeof contextReport, 'readSessionContextReport'>>;
let readTrims: ReturnType<typeof spyOn<typeof magicContext, 'readMagicContext'>>;
const previousExpanded = useUIStore.getState().workStatusExpandedSections;

beforeEach(() => {
  jest.useFakeTimers();
  browser = new Window({ url: 'http://localhost' });
  const globals = {
    window: browser, document: browser.document, navigator: browser.navigator,
    HTMLElement: browser.HTMLElement, Element: browser.Element, Node: browser.Node, Event: browser.Event,
    localStorage: browser.localStorage, IS_REACT_ACT_ENVIRONMENT: true,
    getComputedStyle: browser.getComputedStyle.bind(browser),
  };
  const originals = Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  restoreGlobals = () => {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  };
  const childStores = new ChildStoreManager({ seedSessions: () => [] });
  const runtimeKey = 'context-section-test';
  system = {
    childStores, runtimeKey, directory,
    sdk: OpenCode.make({ baseUrl: 'http://context-section.test' }),
    messageLoader: new SessionMessageLoader(childStores, {
      runtimeKey,
      sdk: { getSessionMessages: async () => ({ items: [], cursor: {} }) },
    }),
    currentDirectory: { get: () => directory, subscribe: () => () => {} },
  };
  read = spyOn(contextReport, 'readSessionContextReport').mockResolvedValue(report);
  readTrims = spyOn(magicContext, 'readMagicContext').mockResolvedValue(null);
  useUIStore.setState({ workStatusExpandedSections: {} });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
  read.mockRestore();
  readTrims.mockRestore();
  useUIStore.setState({ workStatusExpandedSections: previousExpanded });
  useSessionWarmingStore.getState().reset();
  system.messageLoader.dispose();
  system.childStores.disposeAll();
  await browser.happyDOM.close();
  restoreGlobals();
});

const flush = async () => {
  for (let round = 0; round < 20; round += 1) await act(async () => { await Promise.resolve(); });
};

const render = async (sessionId: string, messages: Message[], children: Session[] = []) => {
  const store = system.childStores.ensureChild(directory, { bootstrap: false });
  await act(async () => {
    store.setState({ session: [{ ...session, id: sessionId }, ...children], message: { [sessionId]: messages } });
    root.render(
      <I18nProvider>
        <SyncRuntimeContext.Provider value={system}>
          <SyncContext.Provider value={system}>
            <WorkStatusContextUsageSection sessionId={sessionId} directory={directory} visible />
          </SyncContext.Provider>
        </SyncRuntimeContext.Provider>
      </I18nProvider>,
    );
  });
  await flush();
};
const heading = () => container.querySelector<HTMLButtonElement>('button[aria-expanded]');

test('folded it shows the reading, opened it adds the largest parts and sums the rest', async () => {
  await render('sizes', [measured]);
  expect(heading()?.getAttribute('aria-expanded')).toBe('false');
  expect(container.textContent).toContain('20.0% · $1.5');
  expect(container.textContent).not.toContain('Files');

  await act(async () => heading()?.click());
  expect(container.textContent).toContain('20.0% · $1.5');
  expect(container.textContent).toContain('Files20K50%');
  expect(container.textContent).toContain('Shell10K25%');
  expect(container.textContent).toContain('Skills5K13%');
  expect(container.textContent).toContain('Other5K13%');
  expect(container.textContent).not.toContain('Messages');
});

const trimsAt = (limit: number) => readTrims.mockResolvedValue({ limit, trims: [] });
const fillWidth = () => container.querySelector<HTMLElement>('[aria-hidden] > .flex')?.style.width;
const amber = () => container.querySelector('[style*="--status-warning"]')?.textContent;

test('with Magic Context the bar fills toward the next trim and the heading names both sizes', async () => {
  trimsAt(100_000);
  await render('trims', [measured]);
  expect(container.textContent).toContain('40K / 100K · $1.5');
  expect(container.textContent).not.toContain('20.0%');
  expect(fillWidth()).toBe('40%');
  expect(amber()).toBeUndefined();
});

test('a chat a little past its trim size stays calm, and well past it the size turns amber', async () => {
  trimsAt(39_000);
  await render('due', [measured]);
  expect(container.textContent).toContain('40K / 39K');
  expect(amber()).toBeUndefined();
  trimsAt(30_000);
  await render('overdue', [measured]);
  expect(amber()).toBe('40K');
  expect(fillWidth()).toBe('100%');
});

test('a trim size beyond the window keeps the share of the window', async () => {
  trimsAt(5_000_000);
  await render('beyond', [measured]);
  expect(container.textContent).toContain('20.0% · $1.5');
});

test("another chat never shows this chat's trim size, and coming back shows it at once", async () => {
  trimsAt(100_000);
  await render('leaves', [measured]);
  readTrims.mockReturnValue(new Promise<MagicContext>(() => undefined));
  await render('arrives', [measured]);
  expect(container.textContent).toContain('20.0% · $1.5');
  await render('leaves', [measured]);
  expect(container.textContent).toContain('40K / 100K');
});

test('clicking the sizes opens the section, although they carry a tooltip', async () => {
  trimsAt(100_000);
  await render('points', [measured]);
  const sizes = [...container.querySelectorAll<HTMLElement>('[data-work-status-heading] span[id]')].at(-1);
  if (!sizes) throw new Error('Expected the sizes');
  await act(async () => sizes.click());
  expect(heading()?.getAttribute('aria-expanded')).toBe('true');
});

test('folded it keeps the cache hit and the cost split under the heading', async () => {
  await render('split', [measured], [{ ...session, id: 'split-child', cost: 0.25, parentID: 'split' }]);
  expect(heading()?.getAttribute('aria-expanded')).toBe('false');
  expect(container.textContent).toContain('20.0% · $1.75');
  expect(container.textContent).toContain('Cache 0.0%');
  expect(container.textContent).toContain('Session $1.5 · Subagents $0.25');
});

test('open, it keeps its height on a session switch until the new sizes arrive', async () => {
  Object.defineProperty(browser.HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 150 });
  useUIStore.setState({ workStatusExpandedSections: { context: true } });
  const card = () => container.querySelector<HTMLElement>('[data-work-status-section="context"]');
  await render('switch-from', [measured]);
  expect(card()?.style.height).toBe('');

  let answer: (value: SessionContextReport) => void = () => undefined;
  read.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  await render('switch-to', [measured]);
  expect(container.textContent).not.toContain('Files');
  expect(card()?.style.height).toBe('150px');
  await act(async () => answer(report));
  await flush();
  expect(container.textContent).toContain('Files');
  expect(card()?.style.height).toBe('');
});

test('its heading carries only the keep-warm switch beside the title', async () => {
  const headingButtons = () => [...container.querySelectorAll('[data-work-status-heading] button:not([aria-expanded])')]
    .map((button) => button.getAttribute('aria-label'));
  await render('buttons', [measured]);
  expect(headingButtons()).toEqual([]);
  await act(async () => useSessionWarmingStore.setState({ enabled: true }));
  expect(headingButtons()).toEqual(['Keep this session warm']);
});

test('nothing shows before the first reply, and a compaction shows a dash without sizes', async () => {
  await render('stages', []);
  expect(container.textContent).toBe('');
  await render('stages', [measured, compacted]);
  await act(async () => heading()?.click());
  expect(container.textContent).toContain('— · $1.5');
  expect(container.textContent).not.toContain('Files');
});

test('a failed read keeps the reading and can be retried from the open section', async () => {
  read.mockRejectedValueOnce(new Error('offline'));
  await render('fails', [measured]);
  await act(async () => heading()?.click());
  expect(container.textContent).toContain('20.0%');
  const retry = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Retry');
  if (!retry) throw new Error('Expected a Retry button');
  await act(async () => retry.click());
  await act(async () => { jest.advanceTimersByTime(350); });
  await flush();
  expect(container.textContent).toContain('Files20K50%');
});
