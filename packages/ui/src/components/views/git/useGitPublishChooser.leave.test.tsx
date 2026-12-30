import React, { act } from 'react';
import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import type { GitAPI, GitNetworkOperation, GitNetworkOperationPlan, RuntimeAPIs, SourceControlAPI, SourceControlBindingRead } from '@/lib/api/types';

const ENDPOINT = { displayUrl: 'https://example.com/team/repo.git', fingerprint: 'f'.repeat(64) };
const binding: SourceControlBindingRead = {
  status: 'missing', revision: 0, binding: null,
  repository: { repositoryId: 'repo-a', configRevision: 'config-a', bare: false, remotes: [{ name: 'origin', fetch: ENDPOINT, push: ENDPOINT }] },
};
const status = { current: 'main', tracking: 'origin/main', ahead: 0, behind: 2, files: [], isClean: true };
const verification = { mode: 'system' as const, verification: { status: 'unverified' as const, reason: 'system-credentials' as const } };
const plan: GitNetworkOperationPlan = {
  state: 'planned', operationId: 'git_left', runtimeIdentity: { id: 'server-a', platform: 'web' },
  transport: { fetch: verification, push: verification }, completedSteps: [],
  target: {
    operation: 'sync', repositoryId: 'repo-a', bindingRevision: 0, configRevision: 'config-a',
    fetch: { name: 'origin', endpoint: ENDPOINT, sourceRef: 'refs/heads/main', destinationRef: 'refs/remotes/origin/main' },
    pull: { destinationRef: 'refs/heads/main' },
    push: { name: 'origin', endpoint: ENDPOINT, sourceRef: 'refs/heads/main', destinationRef: 'refs/heads/main' },
  },
};
const succeeded: GitNetworkOperation = {
  ...plan, state: 'succeeded', completedSteps: ['validated', 'transferred', 'updated-local-repository'],
  stepResults: [{ step: 'fetch', status: 'succeeded' }, { step: 'pull', status: 'succeeded' }, { step: 'push', status: 'skipped' }],
};

const mountChooser = async (overrides: { tracking?: string | null; onStatus?: () => void; onPlan?: () => void } = {}) => {
  const dom = new Window({ url: 'http://localhost' });
  const originals = new Map<string, PropertyDescriptor | undefined>();
  for (const [name, value] of Object.entries({
    window: dom, document: dom.document, navigator: dom.navigator, Element: dom.Element, HTMLElement: dom.HTMLElement, Node: dom.Node,
    Event: dom.Event, MutationObserver: dom.MutationObserver, getComputedStyle: dom.getComputedStyle.bind(dom),
    requestAnimationFrame: dom.requestAnimationFrame.bind(dom), cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  const { createRoot } = await import('react-dom/client');
  const { I18nProvider } = await import('@/lib/i18n');
  const { RuntimeAPIContext } = await import('@/contexts/runtimeAPIContext');
  const { useGitPublishChooser } = await import('./useGitPublishChooser');
  const calls: string[] = [];
  const git: Partial<GitAPI> = {
    listContributorDestinations: async () => ({ kind: 'ordinary' as const }),
    getGitStatus: async () => { calls.push('status'); overrides.onStatus?.(); return { ...status, tracking: overrides.tracking === undefined ? status.tracking : overrides.tracking }; },
    getGitBranches: async () => ({ all: ['main'], current: 'main', branches: {} }),
    planNetworkOperation: async () => { calls.push('plan'); overrides.onPlan?.(); return plan; },
    executeNetworkOperation: async () => { calls.push('execute'); return succeeded; },
    getNetworkOperation: async () => plan,
  };
  const sourceControl: Partial<SourceControlAPI> = { repositoryBinding: async () => binding };
  const unavailable = (): never => { throw new Error('not used'); };
  const apis: RuntimeAPIs = {
    // SAFETY: preparing and running a sync calls only the Git methods defined above.
    git: git as GitAPI,
    // SAFETY: preparing and running a sync reads only the repository binding.
    sourceControl: sourceControl as SourceControlAPI,
    runtime: { platform: 'web', isDesktop: false, isVSCode: false },
    get terminal() { return unavailable(); }, get files() { return unavailable(); },
    get settings() { return unavailable(); }, get notifications() { return unavailable(); },
  };
  let chooser: ReturnType<typeof useGitPublishChooser> | undefined;
  const Probe = () => {
    chooser = useGitPublishChooser({ directory: '/repo', branch: 'main', chooseContributor: async () => null });
    return null;
  };
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => root.render(<I18nProvider><RuntimeAPIContext.Provider value={apis}><Probe /></RuntimeAPIContext.Provider></I18nProvider>));
  let mounted = true;
  const leave = () => { if (mounted) { mounted = false; act(() => root.unmount()); } };
  return {
    calls, leave,
    sync: async () => {
      if (!chooser) throw new Error('The chooser did not render');
      const execute = await chooser.prepare('sync');
      return execute();
    },
    restore: async () => {
      leave();
      for (const [name, descriptor] of originals) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
      }
      await dom.happyDOM.close();
    },
  };
};

for (const moment of ['reading the repository', 'planning'] as const) {
  test(`a sync finishes when the person opens another project while it is ${moment}`, async () => {
    let leave = () => {};
    const view = await mountChooser(moment === 'planning' ? { onPlan: () => leave() } : { onStatus: () => leave() });
    leave = view.leave;
    try {
      expect((await view.sync())?.state).toBe('succeeded');
      expect(view.calls).toEqual(['status', 'plan', 'execute']);
    } finally { await view.restore(); }
  });
}

test('a sync that still needs a choice stops when the panel that would ask is gone', async () => {
  let leave = () => {};
  const view = await mountChooser({ tracking: null, onStatus: () => leave() });
  leave = view.leave;
  try {
    await expect(view.sync()).rejects.toThrow('publish-cancelled');
    expect(view.calls).toEqual(['status']);
  } finally { await view.restore(); }
});
