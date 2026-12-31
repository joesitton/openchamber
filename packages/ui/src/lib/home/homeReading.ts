import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';

const newestFirst = (left: ChatMessageEntry, right: ChatMessageEntry): number => right.info.time.created - left.info.time.created;

export const mergeNewest = (read: readonly ChatMessageEntry[], known: readonly ChatMessageEntry[]): ChatMessageEntry[] => {
  const ids = new Set(read.map(({ info }) => info.id));
  return [...read, ...known.filter(({ info }) => !ids.has(info.id))].sort(newestFirst);
};
