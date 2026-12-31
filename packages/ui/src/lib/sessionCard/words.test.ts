import { expect, test } from 'bun:test';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import type { Message, Metadata, Part } from '@/lib/opencode/model';
import { lastWordsOf } from './lastWords';
import { readSessionWords } from './words';

type AssistantFields = Partial<Extract<Message, { role: 'assistant' }>>;
const entry = (id: number, role: 'user' | 'assistant', parts: Part[], metadata?: Metadata, extra: AssistantFields = {}): ChatMessageEntry => {
  const base = { id: `msg_${id}`, sessionID: 'ses', time: { created: id }, metadata };
  return { info: role === 'user' ? { ...base, role } : { ...base, role, agent: 'build', providerID: 'fake', modelID: 'demo', ...extra }, parts };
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

test('the totals and the last two steps cover what happened since the last message sent', () => {
  const words = readSessionWords([
    entry(6, 'assistant', [text(6, 'All done.')], undefined, { finish: 'stop', time: { created: 6, completed: 7 } }),
    entry(5, 'assistant', [call(5, 'edit', '/repo/a.ts', [3, 1]), call(51, 'edit', '/repo/b.ts', [10, 0])]),
    entry(4, 'assistant', [call(4, 'edit', '/repo/a.ts', [2, 2]), call(41, 'shell')]),
    entry(3, 'user', [text(3, 'Please fix the login redirect')]),
    entry(2, 'assistant', [call(2, 'edit', '/repo/old.ts', [99, 99])]),
  ]);
  expect(words).toMatchObject({
    said: 'All done.', reply: 'All done.', replyIsError: false, asked: 'Please fix the login redirect', turnEnded: true, complete: true,
    totals: { steps: 4, files: 2, additions: 15, deletions: 3 },
  });
  expect(words.steps.map(({ path }) => path)).toEqual(['/repo/a.ts', '/repo/b.ts']);
});

test('a message another session sent starts a turn without being the words of the user', () => {
  const words = readSessionWords([
    entry(3, 'assistant', [call(3, 'shell')]),
    entry(2, 'user', [text(2, 'Do the next part of the plan')], from),
    entry(1, 'user', [text(1, 'Please run the whole plan')]),
  ]);
  expect(words.asked).toBe('Please run the whole plan');
  expect(words.totals?.steps).toBe(1);
});

test('without the start of the turn there are no totals, because they would be too low', () => {
  const words = readSessionWords([entry(2, 'assistant', [call(2, 'shell')])]);
  expect(words.complete).toBe(false);
  expect(words.totals).toBeNull();
});

test('the message of the user stays beside a to-do list written after it', () => {
  const words = readSessionWords([
    entry(3, 'assistant', [call(3, 'todowrite')]),
    entry(2, 'assistant', [call(2, 'shell')]),
    entry(1, 'user', [text(1, 'Please run the whole plan')]),
  ]);
  expect(words.asked).toBe('Please run the whole plan');
  expect(words.totals?.steps).toBe(2);
});

test('the reply belongs to the last message, and a message of only files is named after them', () => {
  const file: Part = { id: 'file', sessionID: 'ses', messageID: 'msg_3', type: 'file', mime: 'image/png', filename: 'bug.png', url: 'data:' };
  const words = readSessionWords([entry(3, 'user', [file]), entry(2, 'assistant', [text(2, 'An older answer')]), entry(1, 'user', [text(1, 'Hi')])]);
  expect(words).toMatchObject({ asked: 'bug.png', reply: '', turnEnded: false });
});

test('a turn that wrote nothing has no last words, whatever the turn before it said', () => {
  const words = readSessionWords([
    entry(3, 'user', [text(3, 'Now delete the old table')]),
    entry(2, 'assistant', [text(2, 'The login is fixed.')]),
    entry(1, 'user', [text(1, 'Fix the login')]),
  ]);
  expect(words).toMatchObject({ asked: 'Now delete the old table', said: '' });
});

test('the last words are the end of the reply, as plain text', () => {
  expect(lastWordsOf('Done.\n\n**OK to push** this `evening`?')).toBe('OK to push this evening?');
  expect(lastWordsOf('Next:\n- write it\n- [test](https://a.b) it')).toBe('test it');
  expect(lastWordsOf('Pick one.\n\n```openui-lang\nroot = Stack([a])\n\na = Text("x")\n```')).toBe('Pick one.');
  expect(lastWordsOf('Still writing.\n\n```ts\nconst a = 1;')).toBe('Still writing.');
  expect(lastWordsOf('Numbers below.\n\n| a | b |\n|---|---|\n| 1 | 2 |')).toBe('Numbers below.');
  expect(lastWordsOf('')).toBe('');
});
