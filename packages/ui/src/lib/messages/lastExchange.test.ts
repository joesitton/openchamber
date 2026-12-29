import { describe, expect, test } from 'bun:test';
import type { Message, Part } from '@/lib/opencode/model';
import { STOPPED_TURN_MESSAGE } from './assistantError';
import { lastExchange } from './lastExchange';

const tokens = { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } };
let count = 0;
const textPart = (messageID: string, text: string): Part => ({ id: `${messageID}:text`, sessionID: 'ses', messageID, type: 'text', text });
const user = (text: string) => {
  const id = `msg_${count += 1}`;
  const info: Message = { id, sessionID: 'ses', role: 'user', time: { created: count } };
  return { info, parts: [textPart(id, text)] };
};
const assistant = (text: string | null, extra: Partial<Extract<Message, { role: 'assistant' }>> = {}) => {
  const id = `msg_${count += 1}`;
  const info: Message = {
    id, sessionID: 'ses', role: 'assistant', providerID: 'p', modelID: 'm', agent: 'build',
    cost: 0, tokens, time: { created: count }, ...extra,
  };
  return { info, parts: text === null ? [] : [textPart(id, text)] };
};

describe('last exchange', () => {
  test('is the last question and the last text that answers it, without markdown', () => {
    const records = [user('old'), assistant('old answer'), user('Fix the **totals**'), assistant('Looking.'), assistant('## Done\n\nSee [the file](/a.ts) and `sum()`.\n- one'), assistant(null)];
    expect(lastExchange(records)).toEqual({ asked: 'Fix the totals', replied: 'Done See the file and sum(). one', failed: false });
  });

  test('never shows an older answer under a new question', () => {
    expect(lastExchange([user('one'), assistant('first'), user('two')])).toEqual({ asked: 'two', replied: '', failed: false });
  });

  test('shows the reply when its question is older than what is loaded', () => {
    expect(lastExchange([assistant('Still going.')])).toEqual({ asked: '', replied: 'Still going.', failed: false });
  });

  test('says why a turn failed, and leaves UI block code out', () => {
    expect(lastExchange([user('go'), assistant(null, { error: { type: 'unknown', message: 'Rate limited' } })])).toEqual({ asked: 'go', replied: 'Opencode failed to send message with error: Rate limited', failed: true });
    expect(lastExchange([user('go'), assistant('Here it is.\n\n```openui-lang\nroot = Stack([a])\na = Text("x")\n```')]).replied).toBe('Here it is.');
  });

  test('a turn the user stopped is no failure', () => {
    expect(lastExchange([user('go'), assistant(null, { error: { type: 'aborted', message: 'aborted' } })])).toEqual({ asked: 'go', replied: STOPPED_TURN_MESSAGE, failed: false });
  });

  test('names the attachments of a message without text', () => {
    const { info } = user('');
    const file: Part = { id: 'file', sessionID: 'ses', messageID: info.id, type: 'file', mime: 'image/png', filename: 'bug.png', url: 'data:' };
    expect(lastExchange([{ info, parts: [file] }]).asked).toBe('bug.png');
  });

  test('is empty without messages', () => {
    expect(lastExchange([])).toEqual({ asked: '', replied: '', failed: false });
  });
});
