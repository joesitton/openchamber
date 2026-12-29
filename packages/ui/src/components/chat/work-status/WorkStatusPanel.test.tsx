import { afterEach, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useRightSlotStore } from '@/components/layout/rightSlot';
import { RuntimeAPIContext } from '@/contexts/runtimeAPIContext';
import { I18nProvider } from '@/lib/i18n';
import { opencodeClient } from '@/lib/opencode/client';
import type { Message, Session } from '@/lib/opencode/model';
import { clearWorktreeBootstrapState, markWorktreeBootstrapPending } from '@/lib/worktrees/worktreeBootstrap';
import { useSync } from '@/sync/use-sync';
import { getRuntimeKey } from '@/lib/runtime-switch';
import { useGitStore } from '@/stores/useGitStore';
import { useUIStore } from '@/stores/useUIStore';
import { ChildStoreManager } from '@/sync/child-store';
import { SessionMessageLoader } from '@/sync/session-message-loader';
import { SyncContext, SyncRuntimeContext, type SyncSystem } from '@/sync/sync-runtime-context';
import { createWebAPIs } from '../../../../../web/src/api/index';
import { WORK_STATUS_SECTION_IDS, type WorkStatusPanelSectionId } from './sections';

const directory = '/work-status-panel-test';
const runtimeAPIs = createWebAPIs();
const session: Session = {
  id: 'root', cost: 1.5, projectID: 'project', directory, title: 'root',
  time: { created: 0, updated: 0 },
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
};
const reply: Message = {
  id: 'answer', sessionID: 'root', role: 'assistant', time: { created: 1 },
  agent: 'build', providerID: 'test', modelID: 'test',
  tokens: { input: 40_000, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
};

let WorkStatusPanel: typeof import('./WorkStatusPanel').WorkStatusPanel;
let browser: Window;
let root: Root;
let container: HTMLElement;
let system: SyncSystem;
let restoreGlobals: () => void;
const previousHidden = useUIStore.getState().workStatusHiddenSections;

beforeEach(async () => {
  browser = new Window({ url: 'http://localhost' });
  const globals = {
    window: browser, document: browser.document, navigator: browser.navigator,
    Node: browser.Node, Element: browser.Element, HTMLElement: browser.HTMLElement,
    HTMLButtonElement: browser.HTMLButtonElement, HTMLInputElement: browser.HTMLInputElement,
    HTMLIFrameElement: browser.HTMLIFrameElement, SVGElement: browser.SVGElement,
    Document: browser.Document, DocumentFragment: browser.DocumentFragment,
    Event: browser.Event, CustomEvent: browser.CustomEvent, MouseEvent: browser.MouseEvent, KeyboardEvent: browser.KeyboardEvent,
    MutationObserver: browser.MutationObserver, ResizeObserver: browser.ResizeObserver,
    localStorage: browser.localStorage, getComputedStyle: browser.getComputedStyle.bind(browser),
    requestAnimationFrame: browser.requestAnimationFrame.bind(browser),
    cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser), IS_REACT_ACT_ENVIRONMENT: true,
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
  ({ WorkStatusPanel } = await import('./WorkStatusPanel'));
  const childStores = new ChildStoreManager({ seedSessions: () => [] });
  const runtimeKey = 'work-status-panel-test';
  system = {
    childStores, runtimeKey, directory,
    sdk: OpenCode.make({ baseUrl: 'http://work-status-panel.test' }),
    messageLoader: new SessionMessageLoader(childStores, {
      runtimeKey,
      sdk: { getSessionMessages: async () => ({ items: [], cursor: {} }) },
    }),
    currentDirectory: { get: () => directory, subscribe: () => () => {} },
  };
  childStores.ensureChild(directory, { bootstrap: false }).setState({ session: [session], message: { root: [reply] } });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  useGitStore.getState().resetForRuntimeSwitch(getRuntimeKey());
  useUIStore.setState({ workStatusHiddenSections: previousHidden });
  system.messageLoader.dispose();
  system.childStores.disposeAll();
  await browser.happyDOM.close();
  restoreGlobals();
});

let sync: ReturnType<typeof useSync>;
const SyncProbe = () => {
  sync = useSync();
  return null;
};
const settle = async () => { for (let turn = 0; turn < 30; turn += 1) await Promise.resolve(); };

const render = async (workStatusHiddenSections: WorkStatusPanelSectionId[], overlay = false, visible = true, sessionId: string | null = 'root', folder = directory) => {
  await act(async () => {
    useUIStore.setState({ workStatusHiddenSections });
    root.render(
      <I18nProvider>
        <RuntimeAPIContext.Provider value={runtimeAPIs}>
          <SyncRuntimeContext.Provider value={system}>
            <SyncContext.Provider value={system}>
              <SyncProbe />
              <WorkStatusPanel sessionId={sessionId} directory={folder} visible={visible} reserved={!overlay} overlay={overlay} />
            </SyncContext.Provider>
          </SyncRuntimeContext.Provider>
        </RuntimeAPIContext.Provider>
      </I18nProvider>,
    );
  });
};
const chooseButtons = () => [...container.querySelectorAll('button')].filter((button) => (
  (button.getAttribute('aria-label') ?? button.textContent) === 'Choose sections'
));

for (const overlay of [false, true]) test(`${overlay ? 'overlay' : 'docked'}: Choose sections comes after the last card and opens the sections dialog`, async () => {
  await render(WORK_STATUS_SECTION_IDS.filter((id) => id !== 'context'), overlay);
  const card = container.querySelector('[data-work-status-section="context"]');
  const [choose, ...others] = chooseButtons();
  if (!card || !choose) throw new Error('Expected the Context card and the Choose sections button');
  expect(others).toEqual([]);
  expect(card.compareDocumentPosition(choose) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await act(async () => choose.click());
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Panel sections');
});

test('hiding every section keeps the pressed Choose sections button, so focus has a place to return to', async () => {
  await render(WORK_STATUS_SECTION_IDS.filter((id) => id !== 'context'));
  const [pressed] = chooseButtons();
  await render([...WORK_STATUS_SECTION_IDS]);
  expect(container.textContent).toContain('No sections selected');
  expect(chooseButtons()).toHaveLength(1);
  expect(chooseButtons()[0] === pressed).toBe(true);
});

const panelShown = () => container.querySelector('[data-theme-part="work-status"]')?.getAttribute('aria-hidden') === 'false';
const onlyPinned = WORK_STATUS_SECTION_IDS.filter((id) => id !== 'pinned');
const onlyContext = WORK_STATUS_SECTION_IDS.filter((id) => id !== 'context');
const closeFully = async (hidden: WorkStatusPanelSectionId[], overlay = false) => {
  jest.useFakeTimers();
  try {
    await render(hidden, overlay, false);
    await act(async () => { jest.advanceTimersByTime(1000); });
  } finally {
    jest.useRealTimers();
  }
  expect(chooseButtons()).toHaveLength(0);
};

for (const overlay of [false, true]) test(`${overlay ? 'overlay' : 'docked'}: a panel whose sections have nothing to show closes, also when reopened during the fade`, async () => {
  await render(onlyPinned, overlay);
  expect(container.textContent).not.toContain('No sections selected');
  expect(panelShown()).toBe(false);
  if (!overlay) expect(useRightSlotStore.getState().workStatusReserved).toBe(false);
  await render(onlyPinned, overlay, false);
  await render(onlyPinned, overlay);
  expect(panelShown()).toBe(false);
  await closeFully(onlyPinned, overlay);
  await render(onlyPinned, overlay);
  expect(panelShown()).toBe(false);
});

const showUnloadedSession = async () => {
  const store = system.childStores.ensureChild(directory, { bootstrap: false });
  store.setState({ message: {} });
  const reserved: boolean[] = [];
  const stop = useRightSlotStore.subscribe((state) => reserved.push(state.workStatusReserved));
  await render(onlyContext);
  return { store, reserved, stop };
};

test('the column stays open while messages load, then shows the card', async () => {
  const { store, reserved, stop } = await showUnloadedSession();
  expect(panelShown()).toBe(true);
  await act(async () => store.setState({ message: { root: [reply] } }));
  stop();
  expect(container.querySelector('[data-work-status-section="context"]')).not.toBeNull();
  expect(reserved).not.toContain(false);
});

test('the panel closes once messages load and there is still nothing to show', async () => {
  const { store, stop } = await showUnloadedSession();
  stop();
  expect(panelShown()).toBe(true);
  await act(async () => store.setState({ message: { root: [] } }));
  expect(panelShown()).toBe(false);
});

test('a failed message load closes a panel with nothing to show', async () => {
  system.messageLoader.dispose();
  system.messageLoader = new SessionMessageLoader(system.childStores, {
    runtimeKey: system.runtimeKey,
    sdk: { getSessionMessages: async () => { throw new Error('offline'); } },
  });
  const { stop } = await showUnloadedSession();
  stop();
  expect(panelShown()).toBe(true);
  await act(async () => { await system.messageLoader.ensure({ directory, sessionID: 'root' }).catch(() => undefined); });
  expect(panelShown()).toBe(false);
});

for (const outcome of ['a branch', 'no repository', 'a failure'] as const) test(`a new chat keeps its column while git loads, then settles on ${outcome}`, async () => {
  let answer: (isRepository: boolean) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const probe = new Promise<boolean>((resolve, reject) => { answer = resolve; fail = reject; });
  const checkSpy = spyOn(runtimeAPIs.git, 'checkIsGitRepository').mockImplementation(() => probe);
  const statusSpy = spyOn(runtimeAPIs.git, 'getGitStatus').mockImplementation(async () => (
    { current: 'main', tracking: null, ahead: 0, behind: 0, files: [], isClean: true }
  ));
  const reserved: boolean[] = [];
  const stop = useRightSlotStore.subscribe((state) => reserved.push(state.workStatusReserved));
  try {
    await render(WORK_STATUS_SECTION_IDS.filter((id) => id !== 'repository'), false, true, null);
    expect(panelShown()).toBe(true);
    const nestedSearch = new Promise<void>((resolve) => {
      const stopWatching = useGitStore.subscribe((state) => {
        if (!state.nestedReposByRoot.has(directory)) return;
        stopWatching();
        resolve();
      });
    });
    await act(async () => {
      if (outcome === 'a failure') fail(new Error('offline'));
      else answer(outcome === 'a branch');
      await probe.catch(() => undefined);
      for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
    });
    if (outcome === 'no repository') await act(() => nestedSearch);
    expect(panelShown()).toBe(outcome === 'a branch');
    if (outcome === 'a branch') expect(reserved).not.toContain(false);
  } finally {
    stop();
    checkSpy.mockRestore();
    statusSpy.mockRestore();
  }
});

test('showing only an empty section after hiding every one closes the panel', async () => {
  await render([...WORK_STATUS_SECTION_IDS]);
  expect(container.textContent).toContain('No sections selected');
  await render(WORK_STATUS_SECTION_IDS.filter((id) => id !== 'session'));
  expect(panelShown()).toBe(false);
});

test('showing a section with a card after hiding every one keeps the column', async () => {
  await render([...WORK_STATUS_SECTION_IDS]);
  const reserved: boolean[] = [];
  const stop = useRightSlotStore.subscribe((state) => reserved.push(state.workStatusReserved));
  await render(onlyContext);
  stop();
  expect(container.querySelector('[data-work-status-section="context"]')).not.toBeNull();
  expect(reserved).not.toContain(false);
});

const onlyRepository = WORK_STATUS_SECTION_IDS.filter((id) => id !== 'repository');

test('a git read that fails after a worktree is created closes a panel with nothing to show', async () => {
  const checkSpy = spyOn(runtimeAPIs.git, 'checkIsGitRepository').mockImplementation(async () => { throw new Error('offline'); });
  try {
    markWorktreeBootstrapPending(directory);
    await render(onlyRepository, false, true, null);
    expect(panelShown()).toBe(true);
    await act(async () => { clearWorktreeBootstrapState(directory); await settle(); });
    expect(checkSpy).toHaveBeenCalled();
    expect(panelShown()).toBe(false);
  } finally {
    checkSpy.mockRestore();
    clearWorktreeBootstrapState(directory);
  }
});

test('a slow git read for the previous folder does not make the current one wait again', async () => {
  const slow = '/work-status-slow-folder';
  let failSlow: (error: Error) => void = () => {};
  const slowRead = new Promise<boolean>((_resolve, reject) => { failSlow = reject; });
  const checkSpy = spyOn(runtimeAPIs.git, 'checkIsGitRepository').mockImplementation(async (folder) => {
    if (folder === slow) return slowRead;
    throw new Error('offline');
  });
  try {
    const repositoryAndContext = onlyRepository.filter((id) => id !== 'context');
    await render(repositoryAndContext, false, true, 'root', slow);
    await render(repositoryAndContext);
    await act(settle);
    await act(async () => { failSlow(new Error('offline')); await settle(); });
    expect(panelShown()).toBe(true);
    await render(onlyRepository);
    expect(panelShown()).toBe(false);
  } finally {
    checkSpy.mockRestore();
  }
});

for (const outcome of ['a recap', 'no recap', 'a failure'] as const) test(`messages that arrive before the session record keep the column, then it settles on ${outcome}`, async () => {
  const previousRecap = useUIStore.getState().sessionRecapEnabled;
  let answer: (record: Session) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const recordRead = new Promise<Session>((resolve, reject) => { answer = resolve; fail = reject; });
  const recordSpy = spyOn(opencodeClient, 'getSession').mockImplementation(() => recordRead);
  const store = system.childStores.ensureChild(directory, { bootstrap: false });
  store.setState({ session: [], message: {} });
  useUIStore.setState({ sessionRecapEnabled: true });
  const reserved: boolean[] = [];
  const stop = useRightSlotStore.subscribe((state) => reserved.push(state.workStatusReserved));
  try {
    await render(WORK_STATUS_SECTION_IDS.filter((id) => id !== 'recap'));
    let opening: Promise<void> = Promise.resolve();
    await act(async () => { opening = sync.syncSession('root', false, directory); await settle(); });
    expect(recordSpy).toHaveBeenCalled();
    expect(Object.keys(store.getState().message)).toContain('root');
    expect(panelShown()).toBe(true);
    expect(reserved).not.toContain(false);
    await act(async () => {
      if (outcome === 'a failure') fail(new Error('Session not found'));
      else answer(outcome === 'no recap' ? session : {
        ...session, metadata: { openchamber: { assist: { recap: 'Fixed it.', forMessageID: 'answer', generatedAt: 1 } } },
      });
      await opening;
    });
    expect(panelShown()).toBe(outcome === 'a recap');
    if (outcome === 'a recap') expect(reserved).not.toContain(false);
  } finally {
    stop();
    recordSpy.mockRestore();
    useUIStore.setState({ sessionRecapEnabled: previousRecap });
  }
});

test('reopening a panel with a card never gives its column back on the way', async () => {
  await render(onlyContext);
  await closeFully(onlyContext);
  const reserved: boolean[] = [];
  const stop = useRightSlotStore.subscribe((state) => reserved.push(state.workStatusReserved));
  await render(onlyContext);
  stop();
  expect(reserved).not.toContain(false);
  expect(panelShown()).toBe(true);
});
