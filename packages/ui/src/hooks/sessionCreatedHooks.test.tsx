import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installHookTestDom } from '@/components/session/sidebar/test-utils/testDom';
import { dispatchToolViewEvent } from '@/lib/openchamberEvents';
import { GLOBAL_SESSION_TAB_SCOPE, useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useStartedSessionTabs } from './useStartedSessionTabs';
import { useWorktreeTopologyEvents } from './useWorktreeTopologyEvents';

const created = (properties: Record<string, string>) => dispatchToolViewEvent({
  type: 'openchamber:session-created',
  properties: { sessionId: 'new', directory: '/unlisted', createdAt: 1, promptDispatched: false, dispatchedAsCommand: false, ...properties },
});

describe('hooks that follow session-created', () => {
  let root: Root;
  let dom: ReturnType<typeof installHookTestDom>;

  beforeEach(() => {
    dom = installHookTestDom();
    root = createRoot(dom.container);
  });

  afterEach(() => {
    act(() => root.unmount());
    dom.restore();
  });

  test('a session another one started gets a tab, one started by hand does not', () => {
    const { sessionTabsEnabled, sessionTabsForStartedSessions, sessionTabsPerWorkspace } = useUIStore.getState();
    useUIStore.setState({ sessionTabsEnabled: true, sessionTabsForStartedSessions: true, sessionTabsPerWorkspace: false });
    useSessionTabsStore.setState({ tabIds: ['lead', 'other'], previewTabId: null, startedBy: {}, scope: GLOBAL_SESSION_TAB_SCOPE, sets: {} });
    const Probe: React.FC = () => { useStartedSessionTabs(); return null; };
    act(() => root.render(<Probe />));
    act(() => created({ sessionId: 'by-hand' }));
    act(() => created({ startedBySessionId: 'lead' }));
    expect(useSessionTabsStore.getState().tabIds).toEqual(['lead', 'new', 'other']);
    useUIStore.setState({ sessionTabsEnabled, sessionTabsForStartedSessions, sessionTabsPerWorkspace });
  });

  test('a session on another machine or in a space does not look up the worktrees of every project here', () => {
    let discoveries = 0;
    const requestDiscovery = () => { discoveries += 1; };
    // SAFETY: neither event resolves to a project, so the refresh dependencies are never read.
    const dependencies = {} as Parameters<typeof useWorktreeTopologyEvents>[0]['dependencies'];
    const ignore = () => undefined;
    const Probe: React.FC = () => {
      useWorktreeTopologyEvents({ enabled: true, runtimeKey: 'rt', dependencies, requestDiscovery, setUnresolvedProjectPaths: ignore });
      return null;
    };
    act(() => root.render(<Probe />));
    discoveries = 0;
    act(() => created({ directory: '/nodes/a1b2c3d4e5f6/srv/app' }));
    act(() => created({ directory: '/spaces/a1b2c3d4e5f6/repo' }));
    expect(discoveries).toBe(0);
    act(() => created({}));
    expect(discoveries).toBe(1);
  });
});
