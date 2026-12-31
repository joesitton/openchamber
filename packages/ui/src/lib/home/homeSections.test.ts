import { expect, test } from 'bun:test';
import type { Session } from '@/lib/opencode/model';
import type { OverviewSessionFacts } from '@/lib/overview/overviewModel';
import { buildHomeSections, inHeldOrder, pickHomeCards, type HomeEntry } from './homeSections';

const NOW = 1_000_000_000_000;

const session = (id: string, age: number, extra: Partial<Session> = {}): Session => ({
  id, directory: '/repo', projectID: 'p', title: id, cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: 1, updated: NOW - age },
  ...extra,
});

const facts = (value: Session, extra: Partial<OverviewSessionFacts> = {}): OverviewSessionFacts => ({
  session: value, activity: null, blocking: null, prs: [], prsPending: false, issues: [], worktreeDirty: null, ...extra,
});

const unread = (age: number): Session['time'] => ({ created: 1, updated: NOW - age, idle: NOW - age, viewed: 1 });
const build = (entries: OverviewSessionFacts[]) => buildHomeSections(entries, NOW);
const looks = (rows: readonly HomeEntry[]) => rows.map((row) => [row.session.id, row.state.look]);
const ids = (rows: readonly HomeEntry[]) => rows.map((row) => row.session.id);

test('a session that asks something is listed once, under needs you, even while it runs', () => {
  const sections = build([facts(session('a', 2), { blocking: 'permission', activity: 'running' }), facts(session('b', 1), { activity: 'running' })]);
  expect(looks(sections.needsYou)).toEqual([['a', 'asks']]);
  expect(looks(sections.running)).toEqual([['b', 'running']]);
  expect(sections.recent).toEqual([]);
});

test('a session just sent from Home is running before its first activity arrives', () => {
  const sections = buildHomeSections([facts(session('sent', 1)), facts(session('old', 2))], NOW, new Map([['sent', NOW - 500]]));
  expect(looks(sections.running)).toEqual([['sent', 'running']]);
  expect(ids(sections.recent)).toEqual(['old']);
});

test('a sent session goes to recent once its turn has ended, or when nothing came of it for a minute', () => {
  const sentAt = new Map([['done', NOW - 5000], ['lost', NOW - 61_000]]);
  const done = session('done', 1, { time: { created: 1, updated: NOW - 1, idle: NOW - 1000 } });
  const sections = buildHomeSections([facts(done), facts(session('lost', 2))], NOW, sentAt);
  expect(sections.running).toEqual([]);
  expect(ids(sections.recent)).toEqual(['done', 'lost']);
});

test('a reply that has waited for the reader longer than Home follows a session is finished, not asking', () => {
  const age = 20 * 24 * 60 * 60 * 1000;
  const waits = session('old', age, { metadata: { openchamber: { turnSigns: { at: NOW - age, waits_reader: true } } } });
  const sections = build([facts(waits)]);
  expect(sections.needsYou).toEqual([]);
  expect(looks(sections.recent)).toEqual([['old', 'stopped']]);
  expect(sections.recent[0]?.state.request).toBeNull();
});

test('a failed turn that was read moves to recent and still says it failed', () => {
  const sections = build([facts(session('read', 1, { outcome: 'failed' }))]);
  expect(sections.needsYou).toEqual([]);
  expect(looks(sections.recent)).toEqual([['read', 'failed']]);
});

test('a session that only waits for something else is not running', () => {
  const sections = build([facts(session('timer', 1), { activity: 'extensionWait' }), facts(session('helper', 2), { activity: 'subagent' })]);
  expect(sections.running).toEqual([]);
  expect(looks(sections.waiting)).toEqual([['timer', 'waiting'], ['helper', 'waiting']]);
});

test('an error and a reply that waits need you, a failed check only marks its session', () => {
  const waits = { openchamber: { turnSigns: { forMessageID: 'm', at: NOW, waits_reader: true } } };
  const sections = build([
    facts(session('error', 1, { time: unread(1), outcome: 'failed' })),
    facts(session('checks', 2), { prs: [{
      provider: 'github', number: 1, visualState: 'blocked', prState: 'open', draft: false, title: 'Fix login', url: null, base: null, head: null,
      checks: { state: 'failure', total: 1, success: 0, failure: 1, pending: 0 }, canMerge: null, mergeableState: null, repo: null,
    }] }),
    facts(session('waits', 3, { metadata: waits })),
    facts(session('done', 4, { time: unread(4), outcome: 'succeeded' })),
  ]);
  expect(looks(sections.needsYou)).toEqual([['error', 'failed'], ['waits', 'asks']]);
  expect(sections.recent.map((entry) => [entry.session.id, entry.pull, entry.state.unread])).toEqual([
    ['checks', { provider: 'github', number: 1, mark: 'failed' }, false], ['done', null, true],
  ]);
});

test('subagents and archived sessions are not listed, and recent sessions stop at fifty', () => {
  const sections = build([
    facts(session('child', 1, { parentID: 'root' }), { activity: 'running' }),
    facts(session('archived', 1, { time: { created: 1, updated: NOW, archived: NOW } }), { activity: 'running' }),
    ...Array.from({ length: 60 }, (_, index) => facts(session(`s${index}`, index + 1))),
  ]);
  expect(sections.running).toEqual([]);
  expect(sections.recent).toHaveLength(50);
  expect(sections.recent[0].session.id).toBe('s0');
});

const HOUR = 60 * 60 * 1000;

test('cards show who needs you, who is active and who finished in the chosen time', () => {
  const sections = build([
    facts(session('runs', 1), { activity: 'running' }), facts(session('timer', 3), { activity: 'extensionWait' }),
    facts(session('asks', 2), { blocking: 'question' }), facts(session('fresh', HOUR)), facts(session('old', 3 * HOUR)),
  ]);
  const cards = pickHomeCards(sections, NOW, 2);
  expect(ids(cards.needsYou)).toEqual(['asks']);
  expect(ids(cards.active)).toEqual(['runs', 'timer']);
  expect(ids(cards.recent)).toEqual(['fresh']);
  expect(ids(pickHomeCards(sections, NOW, 8).recent)).toEqual(['fresh', 'old']);
});

test('a session keeps its place while others work, and a newcomer goes last', () => {
  const entries = build([facts(session('new', 1), { activity: 'running' }), facts(session('b', 2), { activity: 'running' }), facts(session('a', 3), { activity: 'running' })]).running;
  expect(ids(inHeldOrder(['a', 'gone', 'b'], entries))).toEqual(['a', 'b', 'new']);
});
