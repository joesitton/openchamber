import { foldPromptEntries } from '@/components/chat/lib/promptPreviews';
import { summarizeLiveActivity } from '@/components/chat/lib/turns/liveActivitySummary';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { normalizeUserDisplayParts } from '@/components/chat/message/normalizeUserDisplayParts';
import { markdownToPlainText } from '@/lib/markdownText';
import { readPromptOrigin } from '@/lib/opencode/prompt-origin';
import { isTodoWriteTool } from '@/lib/opencode/tools';
import { readSourceControlProvider } from '@/lib/source-control/providers/registry';
import type { HomeTotals, HomeWords } from './homeTask';
import { lastWordsOf } from './lastWords';

const newestFirst = (left: ChatMessageEntry, right: ChatMessageEntry): number => right.info.time.created - left.info.time.created;

export const mergeNewest = (read: readonly ChatMessageEntry[], known: readonly ChatMessageEntry[]): ChatMessageEntry[] => {
  const ids = new Set(read.map(({ info }) => info.id));
  return [...read, ...known.filter(({ info }) => !ids.has(info.id))].sort(newestFirst);
};

const saidIn = (entries: readonly ChatMessageEntry[]): string => {
  for (const { info, parts } of entries) {
    if (info.role !== 'assistant') continue;
    for (const part of [...parts].reverse()) {
      const words = part.type === 'text' ? lastWordsOf(part.text) : '';
      if (words) return words;
    }
  }
  return '';
};

const promptsIn = (entries: readonly ChatMessageEntry[]): ChatMessageEntry[] => foldPromptEntries([...entries].reverse());

const askedIn = (entries: readonly ChatMessageEntry[]): string | null => {
  const listedAt = entries.findIndex(({ parts }) => parts.some((part) => part.type === 'tool' && isTodoWriteTool(part.tool)));
  const own = promptsIn(listedAt === -1 ? entries : entries.slice(0, listedAt)).filter(({ info }) => readPromptOrigin(info) === undefined).at(-1);
  if (!own) return listedAt === -1 ? null : '';
  const text = normalizeUserDisplayParts(own.parts, readSourceControlProvider).flatMap((part) => (part.type === 'text' ? [part.text] : []));
  return markdownToPlainText(text.join('\n')).replace(/\s+/g, ' ').trim();
};

const totalsIn = (entries: readonly ChatMessageEntry[]): HomeTotals | null => {
  const start = promptsIn(entries).at(-1);
  if (!start) return null;
  const turn = entries.slice(0, entries.findIndex(({ info }) => info.id === start.info.id)).filter(({ info }) => info.role === 'assistant');
  const { files, additions, deletions } = summarizeLiveActivity([...turn].reverse());
  const steps = turn.reduce((count, { parts }) => count + parts.filter((part) => part.type === 'tool').length, 0);
  return { steps, files, additions, deletions };
};

export const readHomeWords = (entries: readonly ChatMessageEntry[]): HomeWords & { complete: boolean } => {
  const asked = askedIn(entries);
  const totals = totalsIn(entries);
  return { said: saidIn(entries), asked: asked ?? '', totals, complete: asked !== null && totals !== null };
};
