import { describe, expect, test } from 'bun:test';
import type { Message, Part } from '@/lib/opencode/model';
import { STOPPED_TURN_MESSAGE } from './assistantError';
import { lastReply } from './lastReply';

const tokens = { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } };
let count = 0;
const assistant = (text: string | null, extra: Partial<Extract<Message, { role: 'assistant' }>> = {}) => {
  const id = `msg_${count += 1}`;
  const info: Message = {
    id, sessionID: 'ses', role: 'assistant', providerID: 'p', modelID: 'm', agent: 'build',
    cost: 0, tokens, time: { created: count }, ...extra,
  };
  const parts: Part[] = text === null ? [] : [{ id: `${id}:text`, sessionID: 'ses', messageID: id, type: 'text', text }];
  return { info, parts };
};

describe('last reply', () => {
  test('is the last text of the turn, without markdown', () => {
    const turn = [assistant('Looking.'), assistant('## Done\n\nSee [the file](/a.ts) and `sum()`.\n- one'), assistant(null)];
    expect(lastReply(turn)).toEqual({ text: 'Done See the file and sum(). one', isError: false });
  });

  test('says why a turn failed, and leaves UI block code out', () => {
    expect(lastReply([assistant(null, { error: { type: 'unknown', message: 'Rate limited' } })])).toEqual({ text: 'Opencode failed to send message with error: Rate limited', isError: true });
    expect(lastReply([assistant('Here it is.\n\n```openui-lang\nroot = Stack([a])\na = Text("x")\n```')]).text).toBe('Here it is.');
  });

  test('a turn the user stopped is no failure', () => {
    expect(lastReply([assistant(null, { error: { type: 'aborted', message: 'aborted' } })])).toEqual({ text: STOPPED_TURN_MESSAGE, isError: false });
  });

  test('is empty without messages', () => {
    expect(lastReply([])).toEqual({ text: '', isError: false });
  });
});
