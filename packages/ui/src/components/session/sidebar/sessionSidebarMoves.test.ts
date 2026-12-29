import { expect, test } from 'bun:test';
import { findSessionSidebarMoves } from './sessionSidebarMoves';
import type { SessionSidebarRow } from './sessionSidebarRowModel';

// SAFETY: finding moves reads only a row's kind, key and session id.
const row = (id: string, section = 'project') => ({ kind: 'session', key: `${section}:${id}`, node: { session: { id } } }) as SessionSidebarRow;
const rows = (...ids: string[]) => ids.map((id) => row(id));

test('only the session that jumped up counts as moved, and the rows it passed keep their old places', () => {
  const moves = findSessionSidebarMoves(rows('a', 'b', 'c', 'd'), rows('d', 'a', 'b', 'c'));
  expect([...(moves?.movedKeys ?? [])]).toEqual(['project:d']);
  expect(moves?.previousIndexByKey.get('project:a')).toBe(0);
});

test('a session that went to another section is followed by its id', () => {
  const moves = findSessionSidebarMoves([row('a', 'recent'), row('b', 'recent')], [row('b', 'running'), row('a', 'recent')]);
  expect([...(moves?.movedKeys ?? [])]).toEqual(['running:b']);
  expect(moves?.previousIndexByKey.get('running:b')).toBe(1);
});

test('rows that only appear, leave or stay put do not slide', () => {
  expect(findSessionSidebarMoves(rows('a', 'b'), rows('new', 'a', 'b'))).toBeNull();
  expect(findSessionSidebarMoves(rows('a', 'b', 'c'), rows('a', 'c'))).toBeNull();
  expect(findSessionSidebarMoves(rows('a', 'b'), rows('a', 'b'))).toBeNull();
});
