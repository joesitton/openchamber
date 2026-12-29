import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Session } from '@/lib/opencode/model';
import { installHookTestDom } from '@/components/session/sidebar/test-utils/testDom';
import { runExpansionKey, sessionExpansionKey } from '@/components/session/sidebar/sessionSidebarRowModel';
import { useExpandedParents } from '@/components/session/sidebar/sessions/useExpandedParents';
import { useBulkFoldNestedSessions } from './useBulkFoldNestedSessions';

let dom: ReturnType<typeof installHookTestDom>;
let root: Root;
let expansion: ReturnType<typeof useExpandedParents>;

const Harness = ({ bulkFold, parents }: { bulkFold: { expanded: boolean } | null; parents: string[] }) => {
  expansion = useExpandedParents();
  useBulkFoldNestedSessions({
    bulkFold,
    childrenMap: new Map(parents.map((id): [string, Session[]] => [id, []])),
    runs: new Map([['run', {}]]),
    expandParents: expansion.expandParents,
    collapseParents: expansion.collapseParents,
  });
  return null;
};
const show = (bulkFold: { expanded: boolean } | null, parents: string[]) => act(async () => root.render(<Harness bulkFold={bulkFold} parents={parents} />));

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

test('Expand all opens every parent and run once, and Collapse all folds them', async () => {
  const top = sessionExpansionKey('project', false, 'top');
  const later = sessionExpansionKey('project', false, 'later');
  const expand = { expanded: true };
  await show(null, ['top']);
  expect(expansion.expandedParents.size).toBe(0);
  await show(expand, ['top']);
  expect([expansion.expandedParents.has(top), expansion.expandedParents.has(runExpansionKey('project', 'run'))]).toEqual([true, true]);

  // One press is applied once: a parent folded by hand or listed later is left alone.
  await act(async () => expansion.toggleParent(top));
  await show(expand, ['top', 'later']);
  expect([expansion.expandedParents.has(top), expansion.expandedParents.has(later)]).toEqual([false, false]);

  await show({ expanded: false }, ['top', 'later']);
  expect(expansion.expandedParents.size).toBe(0);
});
