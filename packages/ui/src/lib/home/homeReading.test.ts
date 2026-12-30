import { expect, test } from 'bun:test';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import type { Metadata, Part } from '@/lib/opencode/model';
import { mergeNewest, readHomeWords } from './homeReading';

const entry = (id: number, role: 'user' | 'assistant', parts: Part[], metadata?: Metadata): ChatMessageEntry => {
  const base = { id: `msg_${id}`, sessionID: 'ses', time: { created: id }, metadata };
  return { info: role === 'user' ? { ...base, role } : { ...base, role, agent: 'build', providerID: 'fake', modelID: 'demo' }, parts };
};
const text = (id: number, value: string): Part => ({ id: `text_${id}`, sessionID: 'ses', messageID: `msg_${id}`, type: 'text', text: value });
const call = (id: number, tool: string, path?: string, lines?: [number, number]): Part => ({
  id: `part_${id}`, callID: `call_${id}`, sessionID: 'ses', messageID: `msg_${id}`, type: 'tool', tool,
  state: {
    status: 'completed', input: path ? { path } : {}, output: '', time: { start: 1, end: 2 },
    metadata: path && lines ? { files: [{ file: path, additions: lines[0], deletions: lines[1] }] } : {},
  },
});
const from = { openchamber: { promptedBy: { sessionID: 'ses_lead' } } };

test('the totals count the steps, files and lines since the last message sent', () => {
  const words = readHomeWords([
    entry(6, 'assistant', [text(6, 'All done.')]),
    entry(5, 'assistant', [call(5, 'edit', '/repo/a.ts', [3, 1]), call(51, 'edit', '/repo/b.ts', [10, 0])]),
    entry(4, 'assistant', [call(4, 'edit', '/repo/a.ts', [2, 2]), call(41, 'shell')]),
    entry(3, 'user', [text(3, 'Please fix the login redirect')]),
    entry(2, 'assistant', [call(2, 'edit', '/repo/old.ts', [99, 99])]),
  ]);
  expect(words).toEqual({
    said: 'All done.', asked: 'Please fix the login redirect', complete: true,
    totals: { steps: 4, files: 2, additions: 15, deletions: 3 },
  });
});

test('a message another session sent starts a turn without being the words of the user', () => {
  const words = readHomeWords([
    entry(3, 'assistant', [call(3, 'shell')]),
    entry(2, 'user', [text(2, 'Do the next part of the plan')], from),
    entry(1, 'user', [text(1, 'Please run the whole plan')]),
  ]);
  expect(words.asked).toBe('Please run the whole plan');
  expect(words.totals?.steps).toBe(1);
});

test('without the start of the turn there are no totals, because they would be too low', () => {
  const words = readHomeWords([entry(2, 'assistant', [call(2, 'shell')])]);
  expect(words.complete).toBe(false);
  expect(words.totals).toBeNull();
});

test('a to-do list hides an older message of the user, and the totals still reach back to it', () => {
  const words = readHomeWords([
    entry(3, 'assistant', [call(3, 'todowrite')]),
    entry(2, 'assistant', [call(2, 'shell')]),
    entry(1, 'user', [text(1, 'Please run the whole plan')]),
  ]);
  expect(words.asked).toBe('');
  expect(words.totals?.steps).toBe(2);
});

test('a newer read replaces the messages it holds and keeps the older ones', () => {
  const old = [entry(2, 'assistant', []), entry(1, 'user', [text(1, 'Hi')])];
  const merged = mergeNewest([entry(3, 'assistant', []), entry(2, 'assistant', [call(2, 'shell')])], old);
  expect(merged.map(({ info, parts }) => [info.id, parts.length])).toEqual([['msg_3', 0], ['msg_2', 1], ['msg_1', 1]]);
});
