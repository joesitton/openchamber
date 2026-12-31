import { expect, test } from 'bun:test';
import type { Session } from '@/lib/opencode/model';
import type { PrVisualSummary } from '@/stores/useGitHubPrStatusStore';
import type { SessionTodo } from '@/stores/useSessionTodosStore';
import type { LiveTool } from '@/sync/session-live-work';
import { sessionPlanOf } from './plan';
import { sessionCardPullOf } from './pull';
import { sessionCardStateOf } from './state';
import { lastStepsOf } from './steps';

const pr = (number: number, checksState: string | null, extra: Partial<PrVisualSummary> = {}): PrVisualSummary => ({
  provider: 'github', number, visualState: checksState === 'failure' ? 'blocked' : 'open', prState: 'open', draft: false, title: null, url: null, base: null, head: null,
  checks: checksState ? { state: checksState, total: 1, success: 0, failure: 0, pending: 0 } : null, canMerge: null, mergeableState: null, repo: null, ...extra,
});
const markOf = (summary: PrVisualSummary) => sessionCardPullOf([summary])?.mark;

test('a pull request has one mark, and a conflict wins over its checks', () => {
  expect(markOf(pr(1, 'success'))).toBe('passed');
  expect(markOf(pr(1, 'pending'))).toBe('running');
  expect(markOf(pr(1, 'failure'))).toBe('failed');
  expect(markOf(pr(1, 'failure', { mergeableState: 'dirty' }))).toBe('conflict');
  expect(markOf(pr(1, 'success', { visualState: 'blocked' }))).toBe('conflict');
});

test('unknown or absent checks leave the number without a mark', () => {
  expect(sessionCardPullOf([pr(7, 'unknown')])).toEqual({ provider: 'github', number: 7, mark: null });
  expect(sessionCardPullOf([pr(7, null)])?.mark).toBeNull();
});

test('a merged or closed pull request shows nothing, and a blocked one comes before the others', () => {
  expect(sessionCardPullOf([pr(1, 'success', { prState: 'merged' }), pr(2, 'failure', { prState: 'closed' })])).toBeNull();
  expect(sessionCardPullOf([pr(1, 'success'), pr(2, 'failure')])?.number).toBe(2);
});

const tool = (partID: string, name = 'read'): LiveTool => ({ partID, name, path: null });
const ids = (steps: readonly LiveTool[]) => steps.map(({ partID }) => partID);

test('the last two steps come from the live calls, newest last, and from the messages where those fall short', () => {
  expect(ids(lastStepsOf([tool('old')], { ended: [tool('a'), tool('b')], running: [tool('c')] }))).toEqual(['b', 'c']);
  expect(ids(lastStepsOf([tool('a'), tool('b')], { ended: [], running: [tool('c')] }))).toEqual(['b', 'c']);
  expect(ids(lastStepsOf([tool('a'), tool('b')], { ended: [tool('b')], running: [] }))).toEqual(['a', 'b']);
  expect(ids(lastStepsOf([tool('a'), tool('b')], undefined))).toEqual(['a', 'b']);
  expect(lastStepsOf([], undefined)).toEqual([]);
});

test('the plan names the to-do item under way and leaves cancelled ones out', () => {
  const todos: SessionTodo[] = [
    { content: 'Read it', status: 'completed' }, { content: 'Skip it', status: 'cancelled' },
    { content: 'Fix it', status: 'in_progress' }, { content: 'Test it', status: 'pending' },
  ];
  expect(sessionPlanOf(todos)).toEqual({ position: 2, text: 'Fix it', steps: ['done', 'current', 'todo'], texts: ['Read it', 'Fix it', 'Test it'] });
  expect(sessionPlanOf(todos.slice(0, 2))).toBeNull();
});

const session = (extra: Partial<Session> = {}): Session => ({
  id: 'ses', directory: '/repo', projectID: 'p', title: 'ses', cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, time: { created: 1, updated: 5, idle: 5 }, ...extra,
});
const quiet = { blocking: null, activity: null, unread: false };

test('a request wins over work, work over the last outcome, and a reply that waits counts as a question', () => {
  const failed = session({ outcome: 'failed' });
  const waits = session({ metadata: { openchamber: { turnSigns: { forMessageID: 'm', at: 9, waits_reader: true } } } });
  expect(sessionCardStateOf(failed, { ...quiet, blocking: 'permission', activity: 'running' })).toMatchObject({ look: 'asks', request: 'permission' });
  expect(sessionCardStateOf(failed, { ...quiet, activity: 'running' }).look).toBe('running');
  expect(sessionCardStateOf(failed, { ...quiet, activity: 'shell' }).look).toBe('waiting');
  expect(sessionCardStateOf(failed, quiet).look).toBe('failed');
  expect(sessionCardStateOf(session(), quiet).look).toBe('stopped');
  expect(sessionCardStateOf(waits, quiet)).toMatchObject({ look: 'asks', request: 'question' });
  expect(sessionCardStateOf(waits, { ...quiet, activity: 'running' }).look).toBe('running');
});
