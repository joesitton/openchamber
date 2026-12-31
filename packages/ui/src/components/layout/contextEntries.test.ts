import { describe, expect, test } from 'bun:test';
import type { ContextItem } from '@/lib/opencode/session-context-report';
import type { Message, Part, ToolPart } from '@/lib/opencode/model';
import { contentOf, groupEntries, sortEntries, splitPath } from './contextEntries';

const read = (id: string, label: string, tokens: number, messageID = 'msg_1', toolName = 'read'): ContextItem => ({ id, label, tokens, messageID, callID: id, toolName });

describe('groupEntries', () => {
  test('gives a file read several times one row that keeps every call', () => {
    const entries = groupEntries('files', [read('a', 'src/a.ts', 900), read('b', 'src/b.ts', 500), read('c', 'src/a.ts', 300, 'msg_3')]);
    expect(entries.map((entry) => [entry.label, entry.tokens, entry.items.map((item) => item.id)])).toEqual([
      ['src/a.ts', 1_200, ['a', 'c']],
      ['src/b.ts', 500, ['b']],
    ]);
  });

  test('joins reads and changes of a file, but not searches and scripts that only name it', () => {
    const changes = ['read', 'edit', 'write'].map((tool) => read(tool, 'src', 10, 'msg_1', tool));
    const others = ['grep', 'glob', 'ls', 'execute'].map((tool) => read(tool, 'src', 10, 'msg_1', tool));
    expect(groupEntries('files', [...changes, ...others]).map((entry) => entry.items.map((item) => item.id))).toEqual([
      ['read', 'edit', 'write'], ['grep'], ['glob'], ['ls'], ['execute'],
    ]);
  });

  test('a file keeps its row when a later, larger read is listed first', () => {
    const first = read('a', 'src/a.ts', 300);
    const [before] = groupEntries('files', [first]);
    const [after] = groupEntries('files', [read('b', 'src/a.ts', 900, 'msg_2'), first]);
    expect(after.id).toBe(before.id);
  });

  test('keeps equal commands and attachments apart', () => {
    expect(groupEntries('shell', [read('a', 'git status', 20), read('b', 'git status', 10)])).toHaveLength(2);
    const attachment = (id: string): ContextItem => ({ id, label: 'notes.txt', tokens: 5, messageID: 'msg_1' });
    expect(groupEntries('files', [attachment('a'), attachment('b')])).toHaveLength(2);
  });
});

test('sorts by size, or by the newest message with unplaced items last', () => {
  const entries = groupEntries('files', [
    read('old', 'old.ts', 900, 'msg_1'), read('again', 'again.ts', 400, 'msg_2'), { id: 'x', label: 'x', tokens: 300 },
    read('new', 'new.ts', 200, 'msg_3'), read('again2', 'again.ts', 100, 'msg_4'),
  ]);
  expect(sortEntries(entries, 'largest').map((entry) => entry.label)).toEqual(['old.ts', 'again.ts', 'x', 'new.ts']);
  expect(sortEntries(entries, 'newest').map((entry) => entry.label)).toEqual(['again.ts', 'new.ts', 'old.ts', 'x']);
});

test('names a file by its place in the project', () => {
  expect(splitPath('/repo/src/ui/a.ts', '/repo')).toEqual({ name: 'a.ts', folder: 'src/ui' });
  expect(splitPath('a.ts', '/repo')).toEqual({ name: 'a.ts', folder: '' });
  expect(splitPath('/etc/hosts', '/repo')).toEqual({ name: 'hosts', folder: '/etc' });
});

describe('contentOf', () => {
  const base = { sessionID: 'ses_1', time: { created: 1 } };
  const answer: Message = { ...base, id: 'msg_1', role: 'assistant', agent: 'build', providerID: 'p', modelID: 'm' };
  const text = (id: string, type: 'text' | 'reasoning', value: string): Part => ({ id, sessionID: 'ses_1', messageID: 'msg_1', type, text: value, time: { start: 1 } });
  const long = 'This   reply is long enough\nthat OpenCode cuts its label after fifty-six characters.';
  const label = 'This reply is long enough that OpenCode cuts its label a';
  const tool: ToolPart = { id: 'call_2', callID: 'call_2', sessionID: 'ses_1', messageID: 'msg_1', type: 'tool', tool: 'shell', state: { status: 'completed', input: { command: 'ls' }, output: 'a.ts', metadata: {}, time: { start: 1, end: 2 } } };

  test('finds a call by its ID, not by its label', () => {
    const parts = [text('t', 'text', 'ls'), { ...tool, id: 'call_1', callID: 'call_1' }, tool];
    expect(contentOf({ id: 'x', label: 'ls', tokens: 1, messageID: 'msg_1', callID: 'call_2' }, { info: answer, parts })).toEqual({ kind: 'tool', part: tool });
  });

  test('finds a reply by the label OpenCode cut from it', () => {
    const parts = [text('r', 'reasoning', 'Thinking first'), text('t', 'text', long)];
    expect(contentOf({ id: 'x', label, tokens: 1, messageID: 'msg_1' }, { info: answer, parts })).toEqual({ kind: 'markdown', text: long });
  });

  test('reads a prompt as typed and a compaction from its summary', () => {
    const prompt: Message = { ...base, id: 'msg_1', role: 'user' };
    expect(contentOf({ id: 'x', label: '**hi**', tokens: 1, messageID: 'msg_1' }, { info: prompt, parts: [text('t', 'text', '**hi**')] })).toEqual({ kind: 'text', text: '**hi**' });
    const compaction: Message = { ...base, id: 'msg_1', role: 'compaction', status: 'completed', reason: 'auto', summary: '# So far' };
    expect(contentOf({ id: 'x', label: 'Compaction', tokens: 1, messageID: 'msg_1' }, { info: compaction, parts: [] })).toEqual({ kind: 'markdown', text: '# So far' });
  });

  test('shows a command the user ran as a shell call with its output', () => {
    const own: Message = { ...base, id: 'msg_1', role: 'shell', shellID: 'sh_1', command: 'ls', status: 'exited', exit: 0, output: { output: 'a.ts', cursor: 4, size: 4, truncated: false } };
    expect(contentOf({ id: 'x', label: 'ls', tokens: 1, messageID: 'msg_1' }, { info: own, parts: [] })).toMatchObject({
      kind: 'tool', part: { tool: 'shell', state: { status: 'completed', input: { command: 'ls' }, output: 'a.ts' } },
    });
  });

  test('admits when the message no longer holds the item', () => {
    expect(contentOf({ id: 'x', label: 'gone', tokens: 1, messageID: 'msg_1', callID: 'call_9' }, { info: answer, parts: [tool] })).toBeNull();
    expect(contentOf({ id: 'x', label: 'photo.png', tokens: 1, messageID: 'msg_1' }, { info: answer, parts: [] })).toBeNull();
  });
});
