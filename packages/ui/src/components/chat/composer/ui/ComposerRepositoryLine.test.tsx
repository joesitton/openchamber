import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ChatSurfaceContext, type ChatSurfaceMode } from '@/components/chat/chatSurfaceContextValue';
import { TooltipProvider } from '@/components/ui/tooltip';
import { RuntimeAPIContext } from '@/contexts/runtimeAPIContext';
import type { GitStatus } from '@/lib/api/types';
import { I18nProvider } from '@/lib/i18n';
import { ensureChatsRootDirectory } from '@/lib/chatDirectories';
import { opencodeClient } from '@/lib/opencode/client';
import { getRuntimeKey } from '@/lib/runtime-switch';
import { clearWorktreeBootstrapState, markWorktreeBootstrapPending } from '@/lib/worktrees/worktreeBootstrap';
import { getSourceControlStatusKey, useGitHubPrStatusStore } from '@/stores/useGitHubPrStatusStore';
import { useGitStore } from '@/stores/useGitStore';
import { useUIStore } from '@/stores/useUIStore';
import { createWebAPIs } from '../../../../../../web/src/api/index';
import { ComposerRepositoryLine } from './ComposerRepositoryLine';

const directory = '/composer-repository-line';
const runtimeAPIs = createWebAPIs();
const cleanStatus: GitStatus = { current: 'main', tracking: null, ahead: 0, behind: 0, files: [], isClean: true };

let browser: Window;
let root: Root;
let container: HTMLElement;
let restoreGlobals: () => void;
let checkSpy: ReturnType<typeof spyOn<typeof runtimeAPIs.git, 'checkIsGitRepository'>>;
let statusSpy: ReturnType<typeof spyOn<typeof runtimeAPIs.git, 'getGitStatus'>>;
const previousUI = useUIStore.getState();
const previousPulls = useGitHubPrStatusStore.getState();

beforeEach(() => {
  browser = new Window({ url: 'http://localhost' });
  const globals = {
    window: browser, document: browser.document, navigator: browser.navigator,
    Node: browser.Node, Element: browser.Element, HTMLElement: browser.HTMLElement,
    HTMLButtonElement: browser.HTMLButtonElement, SVGElement: browser.SVGElement,
    Event: browser.Event, CustomEvent: browser.CustomEvent, MouseEvent: browser.MouseEvent,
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
  checkSpy = spyOn(runtimeAPIs.git, 'checkIsGitRepository').mockImplementation(async () => true);
  statusSpy = spyOn(runtimeAPIs.git, 'getGitStatus').mockImplementation(async () => cleanStatus);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  checkSpy.mockRestore();
  statusSpy.mockRestore();
  clearWorktreeBootstrapState(directory);
  useGitStore.getState().resetForRuntimeSwitch(getRuntimeKey());
  useUIStore.setState(previousUI, true);
  useGitHubPrStatusStore.setState(previousPulls, true);
  await browser.happyDOM.close();
  restoreGlobals();
});

const settle = async () => { for (let turn = 0; turn < 30; turn += 1) await Promise.resolve(); };
const line = () => container.querySelector<HTMLElement>('[data-composer-repository]');
const buttons = () => [...container.querySelectorAll('button')];
const named = (text: string) => {
  const button = buttons().find((entry) => entry.getAttribute('aria-label')?.startsWith(text));
  if (!button) throw new Error(`Expected a button named ${text}`);
  return button;
};
const watchPanels = () => {
  const opened: unknown[] = [];
  useUIStore.setState({
    openContextSurface: (folder, mode) => { opened.push([folder, mode]); },
    openContextPanelTab: (folder, tab) => { opened.push([folder, tab]); },
  });
  return opened;
};
const render = (folder = directory, surface: ChatSurfaceMode = 'default') => act(async () => {
  root.render(
    <I18nProvider>
      <RuntimeAPIContext.Provider value={runtimeAPIs}>
        <TooltipProvider>
          <ChatSurfaceContext.Provider value={surface}>
            <ComposerRepositoryLine sessionId="root" directory={folder} />
          </ChatSurfaceContext.Provider>
        </TooltipProvider>
      </RuntimeAPIContext.Provider>
    </I18nProvider>,
  );
  await settle();
});

test('shows the branch, how far it is from its remote and the changes, and each opens its panel', async () => {
  const opened = watchPanels();
  statusSpy.mockImplementation(async () => ({
    ...cleanStatus, ahead: 2, behind: 1, isClean: false,
    files: [{ path: 'a.ts', index: ' ', working_dir: 'M' }, { path: 'b.ts', index: ' ', working_dir: 'M' }],
    diffStats: { staged: {}, working: { 'a.ts': { insertions: 5, deletions: 1 }, 'b.ts': { insertions: 3, deletions: 0 } } },
  }));
  await render();
  expect(line()?.textContent).toContain('main↑2 ↓1');
  expect(line()?.textContent).toContain('2+8 −1');
  await act(async () => named('Open Git panel').click());
  await act(async () => named('Open changes').click());
  expect(opened).toEqual([[directory, 'git'], [directory, { mode: 'diff', diffScope: 'working' }]]);
});

test('a clean branch level with its remote shows only its name', async () => {
  await render();
  expect(line()?.textContent).toBe('main');
  expect(buttons()).toHaveLength(1);
});

test('an unfinished merge is named beside the branch', async () => {
  statusSpy.mockImplementation(async () => ({ ...cleanStatus, attentionReason: 'merge' }));
  await render();
  expect(named('Open Git panel').textContent).toBe('mainMerge in progress');
});

test('the pull request of the branch shows its number and checks and opens the Tracker', async () => {
  const opened = watchPanels();
  const context = {
    directory, provider: 'github', instance: 'github.com', accountId: 'github.com#1',
    repositoryId: 'repo', bindingRevision: 1, primaryRemote: 'origin',
  };
  const pulls = useGitHubPrStatusStore.getState();
  const key = getSourceControlStatusKey(context, 'main');
  pulls.commitActiveContexts(getRuntimeKey(), directory, 'test', pulls.beginActiveContextsLoad(getRuntimeKey(), directory, 'test'), [context]);
  pulls.ensureEntry(key);
  useGitHubPrStatusStore.setState((state) => ({
    entries: {
      ...state.entries,
      [key]: {
        ...state.entries[key],
        lastRefreshAt: 1,
        status: {
          connected: true,
          pr: { number: 42, title: 'Move the branch', url: 'https://github.com/acme/app/pull/42', state: 'open', draft: false, base: 'main', head: 'main' },
          checks: { state: 'success', total: 7, success: 7, failure: 0, pending: 0 },
        },
      },
    },
  }));
  await render();
  const button = named('Open pull request');
  expect(button.textContent).toBe('#427/7');
  await act(async () => button.click());
  expect(opened).toEqual([[directory, { mode: 'pr' }]]);
});

test('in VS Code, which has no panels to open, the line reads out what it shows', async () => {
  Object.assign(browser, { __VSCODE_CONFIG__: {} });
  statusSpy.mockImplementation(async () => ({
    ...cleanStatus, ahead: 2, isClean: false, attentionReason: 'merge',
    files: [{ path: 'a.ts', index: ' ', working_dir: 'M' }, { path: 'b.ts', index: ' ', working_dir: 'M' }],
  }));
  await render();
  expect(buttons()).toHaveLength(0);
  const spoken = [...container.querySelectorAll('.sr-only')].map((node) => node.textContent);
  expect(spoken).toEqual(['Merge in progress · main · ↑2', '2 files changed']);
});

for (const outcome of ['a branch', 'no repository', 'a failure'] as const) test(`keeps its height while git loads, then settles on ${outcome}`, async () => {
  let answer: (isRepository: boolean) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const probe = new Promise<boolean>((resolve, reject) => { answer = resolve; fail = reject; });
  checkSpy.mockImplementation(() => probe);
  await render();
  expect(line()).not.toBeNull();
  const nestedSearch = new Promise<void>((resolve) => {
    const stop = useGitStore.subscribe((state) => {
      if (!state.nestedReposByRoot.has(directory)) return;
      stop();
      resolve();
    });
  });
  await act(async () => {
    if (outcome === 'a failure') fail(new Error('offline'));
    else answer(outcome === 'a branch');
    await settle();
  });
  if (outcome === 'no repository') await act(() => nestedSearch);
  expect(line()?.textContent ?? null).toBe(outcome === 'a branch' ? 'main' : null);
});

test('a git read that fails after a worktree is created takes the line away', async () => {
  checkSpy.mockImplementation(async () => { throw new Error('offline'); });
  markWorktreeBootstrapPending(directory);
  await render();
  expect(line()).not.toBeNull();
  await act(async () => { clearWorktreeBootstrapState(directory); await settle(); });
  expect(checkSpy).toHaveBeenCalled();
  expect(line()).toBeNull();
});

test('a slow git read for the previous folder does not make the current one wait again', async () => {
  const slow = '/composer-repository-line-slow';
  let failSlow: (error: Error) => void = () => {};
  const slowRead = new Promise<boolean>((_resolve, reject) => { failSlow = reject; });
  checkSpy.mockImplementation(async (folder) => {
    if (folder === slow) return slowRead;
    throw new Error('offline');
  });
  await render(slow);
  await render();
  expect(line()).toBeNull();
  await act(async () => { failSlow(new Error('offline')); await settle(); });
  expect(line()).toBeNull();
});

test('a chat without a project and the small chat window have no line and read no git', async () => {
  const homeSpy = spyOn(opencodeClient, 'getFilesystemHomeInfo').mockResolvedValue({ home: '/home/me', chatsRoot: '/home/me/chats' });
  try {
    await ensureChatsRootDirectory();
  } finally {
    homeSpy.mockRestore();
  }
  await render('/home/me/chats/2026-12-29/session-1');
  expect(line()).toBeNull();
  await render(directory, 'mini-chat');
  expect(line()).toBeNull();
  expect(checkSpy.mock.calls).toEqual([]);
});
