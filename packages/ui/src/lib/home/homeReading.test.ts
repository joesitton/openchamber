import { expect, test } from 'bun:test';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { mergeNewest } from './homeReading';

const message = (id: number, text: string): ChatMessageEntry => ({
  info: { id: `msg_${id}`, sessionID: 'ses', role: 'user', time: { created: id } },
  parts: [{ id: `text_${id}`, sessionID: 'ses', messageID: `msg_${id}`, type: 'text', text }],
});

test('a newer read replaces the messages it holds and keeps the older ones', () => {
  const merged = mergeNewest([message(3, 'c'), message(2, 'new b')], [message(2, 'old b'), message(1, 'a')]);
  expect(merged.map(({ parts }) => parts.map((part) => (part.type === 'text' ? part.text : '')).join())).toEqual(['c', 'new b', 'a']);
});
