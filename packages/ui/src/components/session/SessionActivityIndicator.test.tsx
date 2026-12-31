import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { I18nProvider } from '@/lib/i18n';
import { LaneStatusIcon } from '@/components/multirun/LaneStatusIcon';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { applyGlobalSessionStatusEvents, replaceGlobalSessionStatusById } from '@/sync/global-session-status';
import { SessionActivityIndicator } from './SessionActivityIndicator';
import { StatusMark } from './StatusMark';

const busy = (sessionID: string) => ({ type: 'session.status' as const, properties: { sessionID, status: { type: 'busy' as const } } });

describe('SessionActivityIndicator', () => {
  let windowInstance: Window;
  let host: HTMLDivElement;
  let root: Root;
  let initialAnimatedActivityIndicators: boolean;
  let globalDescriptors: Map<string, PropertyDescriptor | undefined>;

  const globalNames = ['window', 'document', 'HTMLElement', 'Element', 'Node', 'IS_REACT_ACT_ENVIRONMENT'];

  const renderIndicator = async (props: React.ComponentProps<typeof SessionActivityIndicator>) => {
    await act(async () => root.render(<I18nProvider><SessionActivityIndicator {...props} /></I18nProvider>));
    return host.innerHTML;
  };

  beforeEach(() => {
    windowInstance = new Window();
    initialAnimatedActivityIndicators = useSessionDisplayStore.getState().animatedActivityIndicators;
    globalDescriptors = new Map(globalNames.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
    Object.assign(globalThis, {
      window: windowInstance,
      document: windowInstance.document,
      HTMLElement: windowInstance.HTMLElement,
      Element: windowInstance.Element,
      Node: windowInstance.Node,
      IS_REACT_ACT_ENVIRONMENT: true,
    });
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    try {
      await act(async () => root.unmount());
    } finally {
      useSessionDisplayStore.setState({ animatedActivityIndicators: initialAnimatedActivityIndicators });
      windowInstance.close();
      for (const [name, descriptor] of globalDescriptors) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
      }
    }
  });

  const iconHref = (state: string): string | null | undefined => host
    .querySelector(`[data-session-activity-indicator="${state}"] use`)
    ?.getAttribute('href');

  test('gives each state its own static icon when animated indicators are off', async () => {
    useSessionDisplayStore.setState({ animatedActivityIndicators: false });

    for (const [state, icon] of [
      ['running', 'status-working'],
      ['workflow', 'status-workflow'],
      ['subagent', 'status-agent'],
      ['shell', 'status-command'],
      ['image', 'status-image'],
      ['video', 'status-video'],
      ['pullRequest', 'git-pull-request'],
      ['extensionWait', 'status-extension'],
      ['failed', 'status-failed'],
      ['unread', 'status-unread'],
    ] as const) {
      await renderIndicator({ state, sessionId: 'a' });
      expect(iconHref(state)).toBe(`#oc-${icon}`);
      expect(host.querySelector('[data-session-activity-indicator]')?.classList).toContain('shrink-0');
      expect(host.querySelector('[data-working-mark]')).toBeNull();
    }
  });

  test('labels the state for assistive technology and hover', async () => {
    useSessionDisplayStore.setState({ animatedActivityIndicators: false });
    await renderIndicator({ state: 'shell', sessionId: 'a' });
    const indicator = host.querySelector('[data-session-activity-indicator="shell"]');
    expect(indicator?.getAttribute('aria-label')).toBe('Command running in the background');
    expect(indicator?.getAttribute('title')).toBe('Command running in the background');
  });

  test('a labelled mark is announced whether it moves or not, and an unlabelled one is hidden', async () => {
    const render = (props: React.ComponentProps<typeof StatusMark>) => act(async () => root.render(<StatusMark {...props} />));
    for (const animated of [false, true]) {
      useSessionDisplayStore.setState({ animatedActivityIndicators: animated });
      for (const name of ['status-job', 'status-working'] as const) {
        await render({ name, 'aria-label': 'Busy' });
        expect(host.firstElementChild?.getAttribute('role')).toBe('img');
        expect(host.firstElementChild?.getAttribute('aria-label')).toBe('Busy');
        expect(host.firstElementChild?.hasAttribute('aria-hidden')).toBe(false);
        await render({ name });
        expect(host.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
      }
    }
  });

  test('only the working mark moves, and only while animated indicators are on', async () => {
    useSessionDisplayStore.setState({ animatedActivityIndicators: true });

    for (const state of ['subagent', 'workflow', 'shell', 'image', 'video', 'pullRequest', 'extensionWait', 'failed', 'unread'] as const) {
      await renderIndicator({ state, sessionId: 'a' });
      expect(host.querySelector('[data-working-mark]')).toBeNull();
    }
    await renderIndicator({ state: 'running', sessionId: 'a' });
    expect(host.querySelector('[data-working-mark]')?.classList).toContain('text-status-info');
    await act(async () => useSessionDisplayStore.getState().setAnimatedActivityIndicators(false));
    expect(host.querySelector('[data-working-mark]')).toBeNull();
    expect(iconHref('running')).toBe('#oc-status-working');
  });

  test('a session moves the same way wherever it is drawn, and a paused clock holds it still', async () => {
    useSessionDisplayStore.setState({ animatedActivityIndicators: true });
    const random = spyOn(Math, 'random');
    try {
      random.mockReturnValue(0.99);
      applyGlobalSessionStatusEvents('/repo', [busy('a')]);
      random.mockReturnValue(0);
      applyGlobalSessionStatusEvents('/repo', [busy('b')]);
      const marks = (paused: boolean) => act(async () => root.render(
        <I18nProvider>
          <ClockPausedContext.Provider value={paused}>
            <SessionActivityIndicator state="running" sessionId="a" />
            <LaneStatusIcon status="working" sessionId="a" />
            <SessionActivityIndicator state="running" sessionId="b" />
          </ClockPausedContext.Provider>
        </I18nProvider>,
      ));
      const motions = () => [...host.querySelectorAll('[data-working-mark]')].map((mark) => mark.getAttribute('data-working-mark'));
      await marks(false);
      expect(motions()).toEqual(['wave', 'wave', 'twinkle']);
      await marks(true);
      expect(motions()).toEqual([]);
    } finally {
      random.mockRestore();
      replaceGlobalSessionStatusById(new Map());
    }
  });

  test('a running mark needs no timer of its own', async () => {
    useSessionDisplayStore.setState({ animatedActivityIndicators: true });
    const timer = spyOn(window, 'setInterval');
    try {
      await renderIndicator({ state: 'running', sessionId: 'a' });
      expect(host.querySelector('[data-working-mark]')).not.toBeNull();
      expect(timer).not.toHaveBeenCalled();
    } finally {
      timer.mockRestore();
    }
  });
});
