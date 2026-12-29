import { beforeEach, describe, expect, test } from 'bun:test';

import { GLOBAL_SESSION_TAB_SCOPE, useSessionTabsStore } from './useSessionTabsStore';

const state = () => useSessionTabsStore.getState();

describe('useSessionTabsStore', () => {
  beforeEach(() => {
    useSessionTabsStore.setState({ tabIds: [], previewTabId: null, pinOnOpenIds: [], scope: GLOBAL_SESSION_TAB_SCOPE, sets: {}, closed: [] });
  });

  test('opening a session uses the preview tab, replacing the previous preview in place', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b'] });
    state().ensureTab('c');
    expect(state().tabIds).toEqual(['a', 'b', 'c']);
    expect(state().previewTabId).toBe('c');
    state().reorderTabs('a', 'b');
    state().ensureTab('d');
    expect(state().tabIds).toEqual(['b', 'a', 'd']);
    expect(state().previewTabId).toBe('d');
  });

  test('reopening a session that has a tab changes nothing', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b'], previewTabId: 'b' });
    const before = state().tabIds;
    state().ensureTab('a');
    expect(state().tabIds).toBe(before);
    expect(state().previewTabId).toBe('b');
  });

  test('pinTab keeps the preview tab, so the next open adds a new one', () => {
    state().ensureTab('a');
    state().pinTab('a');
    expect(state().previewTabId).toBeNull();
    state().ensureTab('b');
    expect(state().tabIds).toEqual(['a', 'b']);
    expect(state().previewTabId).toBe('b');
  });

  test('a session pinned before its tab exists opens pinned', () => {
    useSessionTabsStore.setState({ tabIds: ['a'], previewTabId: 'a' });
    state().pinTab('new');
    state().ensureTab('new');
    expect(state().tabIds).toEqual(['a', 'new']);
    expect(state().previewTabId).toBe('a');
    expect(state().pinOnOpenIds).toEqual([]);
  });

  test('a pin asked for in another scope keeps the preview tab that scope already has', () => {
    useSessionTabsStore.setState({ scope: 'rt|/one', tabIds: ['a'], previewTabId: 'a', sets: { 'rt|/two': { tabIds: ['b', 'moved'], previewTabId: 'moved' } } });
    state().pinTab('moved');
    state().enterScope('rt|/two', () => []);
    state().ensureTab('moved');
    expect(state().tabIds).toEqual(['b', 'moved']);
    expect(state().previewTabId).toBeNull();
    expect(state().pinOnOpenIds).toEqual([]);
  });

  test('dragging the preview tab pins it', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b'], previewTabId: 'b' });
    state().reorderTabs('b', 'a');
    expect(state().tabIds).toEqual(['b', 'a']);
    expect(state().previewTabId).toBeNull();
  });

  test('lanes of one run share a tab, keeping its pinned or preview state', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'lane-1', 'b', 'lane-2'], previewTabId: 'b' });
    state().ensureTab('lane-3', ['lane-1', 'lane-2', 'lane-3']);
    expect(state().tabIds).toEqual(['a', 'lane-3', 'b']);
    expect(state().previewTabId).toBe('b');

    useSessionTabsStore.setState({ tabIds: ['a', 'lane-1'], previewTabId: 'lane-1' });
    state().ensureTab('lane-2', ['lane-1', 'lane-2']);
    expect(state().tabIds).toEqual(['a', 'lane-2']);
    expect(state().previewTabId).toBe('lane-2');
  });

  test('closing tabs clears the preview when it goes', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b', 'c'], previewTabId: 'b' });
    state().closeTab('b');
    expect(state().tabIds).toEqual(['a', 'c']);
    expect(state().previewTabId).toBeNull();

    useSessionTabsStore.setState({ tabIds: ['a', 'b', 'c'], previewTabId: 'b' });
    state().closeOtherTabs('c', ['b', 'c']);
    expect(state()).toMatchObject({ tabIds: ['a', 'c'], previewTabId: null });
    state().closeOtherTabs('c');
    expect(state().tabIds).toEqual(['c']);
    expect(state().previewTabId).toBeNull();

    useSessionTabsStore.setState({ tabIds: ['a', 'b'], previewTabId: 'b' });
    state().removeTabs(['b']);
    expect(state().tabIds).toEqual(['a']);
    expect(state().previewTabId).toBeNull();
  });

  test('a closed tab reopens kept, where it was', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b', 'c'], previewTabId: 'b' });
    state().closeTab('b');
    state().reopenTab('b');
    expect(state()).toMatchObject({ tabIds: ['a', 'b', 'c'], previewTabId: null, closed: [] });
  });

  test('a tab whose neighbours are gone too reopens at the end of what is left', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b', 'c'] });
    state().closeTab('c');
    state().closeTab('b');
    expect(state().closed.map(({ id }) => id)).toEqual(['b', 'c']);
    state().reopenTab('c');
    expect(state().tabIds).toEqual(['a', 'c']);
  });

  test('Close other tabs can be taken back one tab at a time, in the old order', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b', 'keep', 'c'] });
    state().closeOtherTabs('keep');
    for (const id of state().closed.map((entry) => entry.id)) state().reopenTab(id);
    expect(state().tabIds).toEqual(['a', 'b', 'keep', 'c']);
  });

  test('closed tabs belong to the set they were closed in, newest first and once each', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b'] });
    state().closeTab('a');
    state().closeTab('b');
    state().ensureTab('a');
    state().closeTab('a');
    expect(state().closed.map(({ id }) => id)).toEqual(['a', 'b']);
    state().enterScope('wt', () => ['w1']);
    state().reopenTab('a');
    expect(state().tabIds).toEqual(['w1']);
    state().enterScope(GLOBAL_SESSION_TAB_SCOPE, () => []);
    state().reopenTab('a');
    expect(state().tabIds).toEqual(['a']);
  });

  test('a closed tab opened again some other way is no longer a closed tab', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'x'], closed: [{ id: 'a', index: 3, scope: 'other' }] });
    state().closeTab('a');
    state().ensureTab('a');
    state().ensureTab('b');
    expect(state().tabIds).toEqual(['x', 'b']);
    expect(state().closed).toEqual([{ id: 'a', index: 3, scope: 'other' }]);
  });

  test('only the last 50 closed tabs are remembered', () => {
    useSessionTabsStore.setState({ tabIds: Array.from({ length: 60 }, (_, i) => `s${i}`) });
    state().closeOtherTabs('s59');
    expect(state().closed).toHaveLength(50);
    expect(state().closed[0]?.id).toBe('s0');
  });

  test('a session that is gone or moved to another folder is no longer a closed tab', () => {
    useSessionTabsStore.setState({ scope: 'a|/repo', tabIds: ['gone', 'moved', 'x'], closed: [{ id: 'gone', index: 0, scope: 'b|/repo' }] });
    state().closeTab('gone');
    state().closeTab('moved');
    state().removeTabs(['gone'], 'a');
    expect(state().closed).toEqual([{ id: 'moved', index: 0, scope: 'a|/repo' }, { id: 'gone', index: 0, scope: 'b|/repo' }]);
    state().followSessionMove('moved', 'a|/wt', 'a|', () => []);
    expect(state().closed.map(({ id }) => id)).toEqual(['gone']);
  });

  test('reorderTabs ignores unknown ids', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b', 'c'] });
    state().reorderTabs('c', 'a');
    expect(state().tabIds).toEqual(['c', 'a', 'b']);
    const before = state().tabIds;
    state().reorderTabs('x', 'a');
    expect(state().tabIds).toBe(before);
  });

  test('pinning never closes another pinned tab, however many are open', () => {
    const open = Array.from({ length: 30 }, (_, i) => `s${i}`);
    useSessionTabsStore.setState({ tabIds: open });

    state().ensureTab('sent');
    state().pinTab('sent');
    expect(state().tabIds).toEqual([...open, 'sent']);

    state().pinTab('created');
    state().ensureTab('created');
    expect(state().tabIds).toEqual([...open, 'sent', 'created']);

    state().ensureTab('dragged');
    state().reorderTabs('dragged', 's0');
    expect(state().tabIds).toEqual(['dragged', ...open, 'sent', 'created']);

    useSessionTabsStore.setState({ scope: 'rt|/repo', tabIds: ['moved'], previewTabId: null, sets: { 'rt|/wt': { tabIds: open, previewTabId: null } } });
    state().followSessionMove('moved', 'rt|/wt', 'rt|', () => []);
    expect(state().sets['rt|/wt']?.tabIds).toEqual([...open, 'moved']);
  });

  test('removeTabs drops only confirmed-gone ids and no-ops otherwise', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b'] });
    const before = state().tabIds;
    state().removeTabs(['x']);
    expect(state().tabIds).toBe(before);
    state().removeTabs(['a']);
    expect(state().tabIds).toEqual(['b']);
  });

  test('each scope keeps its own working set, and a new scope opens with its seed pinned', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'b'], previewTabId: 'b' });
    state().enterScope('wt', () => ['w1', 'w2']);
    expect(state().tabIds).toEqual(['w1', 'w2']);
    expect(state().previewTabId).toBeNull();
    state().ensureTab('w3');
    expect(state().previewTabId).toBe('w3');

    state().enterScope(GLOBAL_SESSION_TAB_SCOPE, () => ['never']);
    expect(state().tabIds).toEqual(['a', 'b']);
    expect(state().previewTabId).toBe('b');

    // Back again: the set it left, not a fresh seed.
    state().enterScope('wt', () => ['other']);
    expect(state().tabIds).toEqual(['w1', 'w2', 'w3']);
    expect(state().previewTabId).toBe('w3');
  });

  test('entering the shown scope changes nothing, and a seed is capped', () => {
    useSessionTabsStore.setState({ tabIds: ['a'] });
    const before = state().tabIds;
    state().enterScope(GLOBAL_SESSION_TAB_SCOPE, () => ['x']);
    expect(state().tabIds).toBe(before);
    state().enterScope('big', () => Array.from({ length: 15 }, (_, i) => `s${i}`));
    expect(state().tabIds).toHaveLength(10);
  });

  test('removeTabs drops a gone session from every scope', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'gone'] });
    state().enterScope('wt', () => ['gone', 'w1']);
    state().removeTabs(['gone']);
    expect(state().tabIds).toEqual(['w1']);
    expect(state().sets[GLOBAL_SESSION_TAB_SCOPE]?.tabIds).toEqual(['a']);
  });

  test('deleting a session on one server leaves its imported copy pinned on another', () => {
    useSessionTabsStore.setState({ scope: 'a|/repo', tabIds: ['gone', 'a1'], previewTabId: null, sets: {
      'b|/repo': { tabIds: ['gone', 'b1'], previewTabId: null },
      global: { tabIds: ['gone'], previewTabId: null },
    } });
    state().removeTabs(['gone'], 'a');
    expect(state().tabIds).toEqual(['a1']);
    expect(state().sets['b|/repo']?.tabIds).toEqual(['gone', 'b1']);
    expect(state().sets.global?.tabIds).toEqual([]);
  });

  test('a moved session takes its tab from the folder it left to the one it went to', () => {
    useSessionTabsStore.setState({ scope: 'rt|/repo', tabIds: ['slack', 'moved'], previewTabId: 'moved', sets: { global: { tabIds: ['moved'], previewTabId: null } } });
    state().followSessionMove('moved', 'rt|/wt', 'rt|', () => ['moved']);
    expect(state().tabIds).toEqual(['slack']);
    expect(state().previewTabId).toBeNull();
    // A scope never shown opens with its seed; the global set is another setting's and stays.
    expect(state().sets['rt|/wt']).toEqual({ tabIds: ['moved'], previewTabId: null });
    expect(state().sets.global?.tabIds).toEqual(['moved']);

    // Into a set the user already has: appended there, out of every other one.
    useSessionTabsStore.setState({ scope: 'rt|/wt', tabIds: ['w1'], previewTabId: null, sets: { 'rt|/repo': { tabIds: ['moved'], previewTabId: null }, 'other|/repo': { tabIds: ['moved'], previewTabId: null } } });
    state().followSessionMove('moved', 'rt|/wt', 'rt|', () => []);
    expect(state().tabIds).toEqual(['w1', 'moved']);
    expect(state().sets['rt|/repo']?.tabIds).toEqual([]);
    expect(state().sets['other|/repo']?.tabIds).toEqual(['moved']);
  });

  test('a move into a never-shown folder keeps the moved tab and seeds at most nine others', () => {
    const recent = Array.from({ length: 12 }, (_, index) => `s${index}`);
    useSessionTabsStore.setState({ scope: 'rt|/repo', tabIds: ['moved'], previewTabId: null, sets: {} });
    state().followSessionMove('moved', 'rt|/wt', 'rt|', () => [...recent, 'moved']);
    expect(state().sets['rt|/wt']?.tabIds).toEqual([...recent.slice(0, 9), 'moved']);
  });

  test('a move before the session list loaded leaves the destination to its first visit', () => {
    useSessionTabsStore.setState({ scope: 'rt|/repo', tabIds: ['moved'], previewTabId: null, sets: {} });
    state().followSessionMove('moved', 'rt|/wt', 'rt|', () => null);
    expect(state().tabIds).toEqual([]);
    expect(state().sets['rt|/wt']).toBeUndefined();
    state().enterScope('rt|/wt', () => ['moved', 'w1']);
    expect(state().tabIds).toEqual(['moved', 'w1']);
  });

  test('a moved session without a tab opens none', () => {
    useSessionTabsStore.setState({ scope: 'rt|/repo', tabIds: ['a'], previewTabId: null, sets: {} });
    const before = state();
    state().followSessionMove('moved', 'rt|/wt', 'rt|', () => ['moved']);
    expect(state()).toBe(before);
  });

  test('sessions one session starts line up after its tab in start order, kept', () => {
    useSessionTabsStore.setState({ tabIds: ['lead', 'other', 'peek'], previewTabId: 'peek' });
    state().addStartedTab('one', 'lead', GLOBAL_SESSION_TAB_SCOPE, () => []);
    state().addStartedTab('two', 'lead', GLOBAL_SESSION_TAB_SCOPE, () => []);
    expect(state().tabIds).toEqual(['lead', 'one', 'two', 'other', 'peek']);
    expect(state().previewTabId).toBe('peek');

    // Without a tab of its own, the starter gives no place: the end of the bar.
    state().addStartedTab('three', 'unlisted', GLOBAL_SESSION_TAB_SCOPE, () => []);
    expect(state().tabIds.at(-1)).toBe('three');
  });

  test('sessions a started session starts stay with it, before the next one of the first starter', () => {
    useSessionTabsStore.setState({ tabIds: ['a', 'other'], startedBy: {} });
    for (const [id, starter] of [['b', 'a'], ['c', 'b'], ['d', 'a'], ['e', 'b']] as const) {
      state().addStartedTab(id, starter, GLOBAL_SESSION_TAB_SCOPE, () => []);
    }
    expect(state().tabIds).toEqual(['a', 'b', 'c', 'e', 'd', 'other']);
  });

  test('a started session that already has a tab keeps its place, and a preview becomes kept', () => {
    useSessionTabsStore.setState({ tabIds: ['lead', 'a', 'new'], previewTabId: 'new' });
    state().addStartedTab('new', 'lead', GLOBAL_SESSION_TAB_SCOPE, () => []);
    expect(state()).toMatchObject({ tabIds: ['lead', 'a', 'new'], previewTabId: null });
  });

  test('a started session joins the set of a starter that is off screen', () => {
    useSessionTabsStore.setState({ scope: 'rt|/other', tabIds: ['x'], previewTabId: 'x', sets: { 'rt|/repo': { tabIds: ['lead', 'a'], previewTabId: 'a' } } });
    state().addStartedTab('new', 'lead', 'rt|/repo', () => ['never']);
    expect(state()).toMatchObject({ scope: 'rt|/other', tabIds: ['x'], previewTabId: 'x' });
    expect(state().sets['rt|/repo']).toEqual({ tabIds: ['lead', 'new', 'a'], previewTabId: 'a' });

    // A set never shown is seeded first; before the session list loaded it stays unseen.
    state().addStartedTab('new', 'w1', 'rt|/wt', () => ['new', 'w1', 'w2']);
    expect(state().sets['rt|/wt']).toEqual({ tabIds: ['w1', 'new', 'w2'], previewTabId: null });
    state().addStartedTab('new', 'lead', 'rt|/late', () => null);
    expect(state().sets['rt|/late']).toBeUndefined();
  });

  test('stored tabs of the one global set carry over', async () => {
    const options = useSessionTabsStore.persist.getOptions();
    const migrated = await options.migrate?.({ tabIds: ['a', 'b'], previewTabId: 'b' }, 0);
    expect(migrated).toEqual({ tabIds: ['a', 'b'], previewTabId: 'b', scope: GLOBAL_SESSION_TAB_SCOPE, sets: {}, closed: [] });
  });
});
