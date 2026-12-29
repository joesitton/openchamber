import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import { OpenCode } from '@opencode/client';
import { I18nProvider } from '@/lib/i18n';
import type { FormRequest } from '@/lib/opencode/model';
import { useSessionTodosStore, type SessionTodo } from '@/stores/useSessionTodosStore';
import { useUIStore } from '@/stores/useUIStore';
import { resetGlobalBlockingRequests } from '@/sync/global-blocking-requests';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { ChildStoreManager } from '@/sync/child-store';
import { SessionMessageLoader } from '@/sync/session-message-loader';
import { SyncContext, SyncRuntimeContext, type SyncSystem } from '@/sync/sync-runtime-context';

let HeaderWorkStatusButton: typeof import('./HeaderWorkStatusButton').HeaderWorkStatusButton;
const directory = '/header-tasks-test';
const sessionId = 'ses_header';
const todos: SessionTodo[] = [
  { content: 'read', status: 'completed' },
  { content: 'build', status: 'in_progress' },
  { content: 'dropped', status: 'cancelled' },
  { content: 'review', status: 'pending' },
];
const form: FormRequest = { id: 'form', sessionID: sessionId, title: 'Question', fields: [{ key: 'answer', type: 'string' }] };

describe('the header Work Status button', () => {
  let win: Window;
  let root: Root;
  let container: HTMLElement;
  let system: SyncSystem;
  let restoreGlobals: () => void;
  let previousUI: ReturnType<typeof useUIStore.getState>;
  let previousSessionUI: ReturnType<typeof useSessionUIStore.getState>;
  const sdk = OpenCode.make({ baseUrl: 'http://header-tasks.test', fetch: () => new Promise<Response>(() => undefined) });

  const seed = () => useSessionTodosStore.setState({
    entries: { [sessionId]: { directory, state: 'ready', todos, revision: 1, failures: 0 } },
  });
  const render = async (showsTasks = true) => {
    await act(async () => root.render(
      <I18nProvider>
        <SyncRuntimeContext.Provider value={system}>
          <SyncContext.Provider value={system}><HeaderWorkStatusButton available showsTasks={showsTasks} /></SyncContext.Provider>
        </SyncRuntimeContext.Provider>
      </I18nProvider>,
    ));
  };
  const text = () => container.querySelector('[data-work-status-toggle]')?.textContent;

  beforeEach(async () => {
    win = new Window({ url: 'http://localhost' });
    const values = {
      window: win, document: win.document, navigator: win.navigator,
      Node: win.Node, Element: win.Element, HTMLElement: win.HTMLElement,
      HTMLIFrameElement: win.HTMLIFrameElement, localStorage: win.localStorage,
      getComputedStyle: win.getComputedStyle.bind(win), ResizeObserver: win.ResizeObserver,
      requestAnimationFrame: win.requestAnimationFrame.bind(win),
      cancelAnimationFrame: win.cancelAnimationFrame.bind(win), IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = Object.keys(values).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
    for (const [name, value] of Object.entries(values)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    restoreGlobals = () => {
      for (const [name, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
      }
    };
    ({ HeaderWorkStatusButton } = await import('./HeaderWorkStatusButton'));
    previousUI = useUIStore.getState();
    previousSessionUI = useSessionUIStore.getState();
    resetGlobalBlockingRequests();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const childStores = new ChildStoreManager({ seedSessions: () => [] });
    const runtimeKey = 'header-tasks-test';
    system = {
      childStores, runtimeKey, sdk, directory,
      messageLoader: new SessionMessageLoader(childStores, {
        runtimeKey,
        sdk: { getSessionMessages: async () => ({ items: [], cursor: {} }) },
      }),
      currentDirectory: { get: () => directory, subscribe: () => () => {} },
    };
    useSessionUIStore.setState({ currentSessionId: sessionId, currentSessionDirectory: directory });
    useUIStore.setState({
      workStatusPanelEnabled: false, workStatusPanelFits: true, workStatusOverlayOpen: false, workStatusHiddenSections: [],
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    system.messageLoader.dispose();
    system.childStores.disposeAll();
    useSessionTodosStore.getState().reset();
    resetGlobalBlockingRequests();
    useUIStore.setState(previousUI, true);
    useSessionUIStore.setState(previousSessionUI, true);
    await win.happyDOM.close();
    restoreGlobals();
  });

  test('counts the steps only while the panel that lists them is closed', async () => {
    seed();
    await render();
    expect(text()).toBe('Toggle work-status panel1/3');

    await act(async () => container.querySelector<HTMLButtonElement>('[data-work-status-toggle]')?.click());
    expect(useUIStore.getState().workStatusPanelEnabled).toBe(true);
    expect(text()).toBe('Toggle work-status panel');
  });

  test('a narrow window shows the count until the overlay opens', async () => {
    seed();
    useUIStore.setState({ workStatusPanelEnabled: true, workStatusPanelFits: false });
    await render();
    expect(text()).toContain('1/3');
    await act(async () => useUIStore.setState({ workStatusOverlayOpen: true }));
    expect(text()).not.toContain('1/3');
  });

  test('says when the plan waits for the user', async () => {
    seed();
    await render();
    const store = system.childStores.ensureChild(directory, { bootstrap: false });
    await act(async () => store.setState({ form: { [sessionId]: [form] } }));
    expect(text()).toBe('Toggle work-status panelWaiting for you 1/3');
  });

  test('reads the list itself while the panel is closed, and not when Tasks is hidden or another page is open', async () => {
    const reads: string[] = [];
    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes('/api/session-todos/')) reads.push(url);
      return Response.json({ revision: 1, state: 'ready', todos });
    });
    try {
      useUIStore.setState({ workStatusHiddenSections: ['tasks'] });
      await render();
      expect(reads).toEqual([]);

      await render(false);
      await act(async () => useUIStore.setState({ workStatusHiddenSections: [] }));
      expect(reads).toEqual([]);
      expect(text()).toBe('Toggle work-status panel');

      await render();
      await act(async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); });
      expect(reads).toHaveLength(1);
      expect(text()).toContain('1/3');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
