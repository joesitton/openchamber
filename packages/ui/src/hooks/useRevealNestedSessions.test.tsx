import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Session } from '@/lib/opencode/model';
import { installHookTestDom } from '@/components/session/sidebar/test-utils/testDom';
import { sessionExpansionKey } from '@/components/session/sidebar/sessionSidebarRowModel';
import { useExpandedParents } from '@/components/session/sidebar/sessions/useExpandedParents';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useRevealNestedSessions } from './useRevealNestedSessions';

const session = (id: string, overrides: Partial<Session> = {}): Session => ({
  id, title: id, projectID: 'p', directory: '/repo', cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: 1, updated: 1 },
  ...overrides,
});
const now = () => ({ created: Date.now(), updated: Date.now() });
const related = (id: string, parentID: string, time = now()) => session(id, { parentID, time, metadata: { openchamber: { kind: 'operator-child', parentID } } });
const key = (id: string) => sessionExpansionKey('project', false, id);

let dom: ReturnType<typeof installHookTestDom>;
let root: Root;
let expansion: ReturnType<typeof useExpandedParents>;

const Harness = ({ sessions, nested, open }: { sessions: Session[]; nested: string[]; open: string | null }) => {
  expansion = useExpandedParents();
  useRevealNestedSessions({
    openNestedSessionId: open,
    nestedSessionIds: new Set(nested),
    sessionById: new Map(sessions.map((entry) => [entry.id, entry])),
    expandParents: expansion.expandParents,
  });
  return null;
};
const show = (sessions: Session[], nested: string[], open: string | null = null) => act(async () => {
  useSessionUIStore.setState({ currentSessionId: open });
  root.render(<Harness sessions={sessions} nested={nested} open={open !== null && nested.includes(open) ? open : null} />);
});
const reload = async () => {
  await act(async () => root.unmount());
  useSessionUIStore.setState({ currentSessionId: null });
  root = createRoot(dom.container);
};

beforeEach(() => {
  const values = new Map<string, string>();
  dom = installHookTestDom({
    getItem: (name) => values.get(name) ?? null, setItem: (name, value) => { values.set(name, value); }, removeItem: (name) => { values.delete(name); },
    clear: () => values.clear(), key: () => null, length: 0,
  });
  root = createRoot(dom.container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.restore();
});

test('opening a nested session unfolds every parent above it, and folding by hand holds until it opens again', async () => {
  const sessions = [session('top'), session('middle', { parentID: 'top' }), session('leaf', { parentID: 'middle' })];
  await show(sessions, ['middle', 'leaf']);
  expect(expansion.expandedParents.size).toBe(0);
  await show(sessions, ['middle', 'leaf'], 'leaf');
  expect([expansion.expandedParents.has(key('top')), expansion.expandedParents.has(key('middle'))]).toEqual([true, true]);
  await act(async () => expansion.toggleParent(key('top')));
  await show([...sessions], ['middle', 'leaf'], 'leaf');
  expect(expansion.expandedParents.has(key('top'))).toBe(false);
  await show(sessions, ['middle', 'leaf']);
  await show(sessions, ['middle', 'leaf'], 'leaf');
  expect(expansion.expandedParents.has(key('top'))).toBe(true);
});

test('a related session that just started unfolds its parent once', async () => {
  await show([session('top')], []);
  const sessions = [session('top'), related('worker', 'top')];
  await show(sessions, ['worker']);
  expect(expansion.expandedParents.has(key('top'))).toBe(true);
  await act(async () => expansion.toggleParent(key('top')));
  await show([...sessions], ['worker']);
  expect(expansion.expandedParents.has(key('top'))).toBe(false);
});

test('a parent folded by hand stays folded after a reload, until the session opens again', async () => {
  const sessions = [session('top'), session('other'), related('worker', 'top')];
  await show(sessions, ['worker'], 'worker');
  await act(async () => expansion.toggleParent(key('top')));
  await reload();
  await show([], []);
  await show(sessions, [], 'worker');
  await show(sessions, ['worker'], 'worker');
  expect(expansion.expandedParents.has(key('top'))).toBe(false);
  await show(sessions, ['worker'], 'other');
  await show(sessions, ['worker'], 'worker');
  expect(expansion.expandedParents.has(key('top'))).toBe(true);
});

test('parents that load after the open session unfold when they arrive', async () => {
  const leaf = session('leaf', { parentID: 'middle' });
  const middle = session('middle', { parentID: 'top' });
  await show([leaf], ['leaf'], 'leaf');
  expect(expansion.expandedParents.has(key('middle'))).toBe(true);
  await act(async () => expansion.toggleParent(key('middle')));
  await show([leaf, middle, session('top')], ['leaf', 'middle'], 'leaf');
  expect([expansion.expandedParents.has(key('top')), expansion.expandedParents.has(key('middle'))]).toEqual([true, false]);
});

test('a subagent or an older related session leaves the parent folded', async () => {
  await show([session('top'), session('subagent', { parentID: 'top', time: now() }), related('old', 'top', { created: 1, updated: 1 })], ['subagent', 'old']);
  expect(expansion.expandedParents.size).toBe(0);
});
