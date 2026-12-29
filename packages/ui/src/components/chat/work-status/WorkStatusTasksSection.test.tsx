import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import { OpenCode } from '@opencode/client';
import { I18nProvider } from '@/lib/i18n';
import type { FormRequest, PermissionRequest } from '@/lib/opencode/model';
import { useSessionTodosStore, type SessionTodo } from '@/stores/useSessionTodosStore';
import { useUIStore } from '@/stores/useUIStore';
import { applyWaitingPageEvent, resetGlobalBlockingRequests } from '@/sync/global-blocking-requests';
import { SyncProvider } from '@/sync/sync-context';
import { getSyncChildStores } from '@/sync/sync-refs';
import type { State } from '@/sync/types';

let WorkStatusTasksSection: typeof import('./WorkStatusTasksSection').WorkStatusTasksSection;
const directory = '/tasks-test';
const sessionId = 'ses_tasks';
const form: FormRequest = { id: 'form', sessionID: sessionId, title: 'Question', fields: [{ key: 'answer', type: 'string' }] };
const permission: PermissionRequest = { id: 'permission', sessionID: sessionId, action: 'shell', resources: ['ls'] };

/** `done` finished steps, then the active one, then the rest. */
const plan = (total: number, done: number): SessionTodo[] => Array.from({ length: total }, (_, index) => ({
  content: `step ${index + 1}`,
  status: index < done ? 'completed' : index === done ? 'in_progress' : 'pending',
}));

describe('Tasks as a step timeline', () => {
  let win: Window;
  let root: Root;
  let container: HTMLElement;
  let restoreGlobals: () => void;
  const sdk = OpenCode.make({ baseUrl: 'http://tasks.test', fetch: () => new Promise<Response>(() => undefined) });

  const show = async (todos: SessionTodo[]) => {
    await act(async () => useSessionTodosStore.setState({
      entries: { [sessionId]: { directory, state: 'ready', todos, revision: 1, failures: 0 } },
    }));
  };
  const publish = async (patch: Partial<State>) => {
    const store = getSyncChildStores().getChild(directory);
    if (!store) throw new Error('Expected directory store');
    await act(async () => store.setState(patch));
  };
  const steps = () => Array.from(container.querySelectorAll('[data-task-step]'), (step) => (
    `${step.getAttribute('data-task-step')}: ${step.textContent}`
  ));
  const press = async (label: string) => {
    const button = Array.from(container.querySelectorAll('button')).find((candidate) => candidate.parentElement?.textContent === label);
    if (!button) throw new Error(`Expected a "${label}" row`);
    await act(async () => button.click());
  };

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
    ({ WorkStatusTasksSection } = await import('./WorkStatusTasksSection'));
    useUIStore.setState({ workStatusExpandedSections: {} });
    resetGlobalBlockingRequests();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(
      <SyncProvider sdk={sdk} directory={directory}>
        <I18nProvider><WorkStatusTasksSection sessionId={sessionId} directory={directory} /></I18nProvider>
      </SyncProvider>,
    ));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    useSessionTodosStore.getState().reset();
    resetGlobalBlockingRequests();
    await win.happyDOM.close();
    restoreGlobals();
  });

  test('keeps the plan\'s own order and leaves cancelled steps out', async () => {
    await show([
      { content: 'read', status: 'completed' },
      { content: 'dropped', status: 'cancelled' },
      { content: 'build', status: 'in_progress' },
      { content: 'review', status: 'pending' },
    ]);
    expect(steps()).toEqual(['done: read', 'current: build', 'todo: review']);
    expect(container.textContent).toContain('1/3');
  });

  test('shows nothing in a session without a list', async () => {
    await show([]);
    expect(container.textContent).toBe('');
  });

  test('folds a long plan around the current step, each side opening on its own', async () => {
    await show(plan(14, 5));
    expect(steps()).toEqual(['done: step 5', 'current: step 6', 'todo: step 7', 'todo: step 8', 'todo: step 9']);

    await press('4 earlier');
    expect(steps()[0]).toBe('done: step 1');
    expect(steps()).toHaveLength(9);

    await press('Show 5 more');
    expect(steps()).toHaveLength(14);
  });

  test('keeps every step in progress in view', async () => {
    await show(plan(14, 1).map((todo, index) => (index === 9 ? { ...todo, status: 'in_progress' } : todo)));
    expect(steps().filter((step) => step.startsWith('current'))).toEqual(['current: step 2', 'current: step 10']);
    expect(steps()).toHaveLength(10);
  });

  test('never folds away a single step', async () => {
    await show(plan(7, 2));
    expect(steps()).toHaveLength(7);
    await show(plan(6, 5));
    expect(steps()).toHaveLength(6);
  });

  test('a finished plan stays, showing its last steps', async () => {
    await show(plan(9, 9));
    expect(steps()).toEqual(['done: step 5', 'done: step 6', 'done: step 7', 'done: step 8', 'done: step 9']);
    expect(container.textContent).toContain('9/9');
  });

  test('marks only the current step blocked while the session waits for the user', async () => {
    await show(plan(3, 1));
    await publish({ form: { [sessionId]: [form] } });
    expect(steps()).toEqual(['done: step 1', 'blocked: step 2Waiting for your answer', 'todo: step 3']);

    await publish({ form: {}, permission: { [sessionId]: [permission] } });
    expect(steps()[1]).toBe('blocked: step 2Waiting for your permission');

    await publish({ permission: {} });
    expect(steps()[1]).toBe('current: step 2');
  });

  test('a page waiting for an answer blocks the current step too', async () => {
    await show(plan(3, 1));
    await act(async () => applyWaitingPageEvent({
      type: 'openchamber.page-waiting',
      properties: { sessionID: sessionId, directory, page: { id: 'call_1', title: 'Pick one' } },
    }, () => directory));
    expect(steps()[1]).toBe('blocked: step 2Waiting for your answer');
  });

  test('collapsed, it still shows the current step', async () => {
    useUIStore.setState({ workStatusExpandedSections: { tasks: false } });
    await show(plan(14, 5));
    expect(steps()).toEqual(['current: step 6']);
  });
});
