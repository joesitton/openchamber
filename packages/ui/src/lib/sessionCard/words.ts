import { foldPromptEntries } from '@/components/chat/lib/promptPreviews';
import { summarizeLiveActivity } from '@/components/chat/lib/turns/liveActivitySummary';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { normalizeUserDisplayParts } from '@/components/chat/message/normalizeUserDisplayParts';
import { markdownToPlainText } from '@/lib/markdownText';
import { lastReply } from '@/lib/messages/lastReply';
import { readPromptOrigin } from '@/lib/opencode/prompt-origin';
import { isTodoWriteTool } from '@/lib/opencode/tools';
import { readSourceControlProvider } from '@/lib/source-control/providers/registry';
import type { LiveTool } from '@/sync/session-live-work';
import { lastWordsOf } from './lastWords';
import { stepsOfTurn } from './steps';

const MAX_TEXT = 200;

export type SessionTotals = { steps: number; files: number; additions: number; deletions: number };
export type SessionWords = {
  asked: string;
  said: string;
  reply: string;
  replyIsError: boolean;
  turnEnded: boolean;
  totals: SessionTotals | null;
  steps: LiveTool[];
};

export const asLine = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);

export const promptTextOf = ({ parts }: ChatMessageEntry): string => {
  const shown = normalizeUserDisplayParts(parts, readSourceControlProvider);
  const text = asLine(markdownToPlainText(shown.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n')));
  return text || shown.flatMap((part) => (part.type === 'file' ? [part.filename || part.mime] : [])).join(', ');
};

export const turnEndOf = (turn: readonly ChatMessageEntry[]): number | null => {
  const last = turn.at(-1)?.info;
  return last?.role === 'assistant' && last.finish !== 'tool-calls' ? last.time.completed ?? null : null;
};

const saidIn = (newestFirst: readonly ChatMessageEntry[]): string => {
  for (const { info, parts } of newestFirst) {
    if (info.role !== 'assistant') continue;
    for (const part of [...parts].reverse()) {
      const words = part.type === 'text' ? lastWordsOf(part.text) : '';
      if (words) return words;
    }
  }
  return '';
};

const totalsOf = (turn: readonly ChatMessageEntry[]): SessionTotals => {
  const { files, additions, deletions } = summarizeLiveActivity(turn);
  const steps = turn.reduce((count, { parts }) => count + parts.filter((part) => part.type === 'tool').length, 0);
  return { steps, files, additions, deletions };
};

export const readSessionWords = (newestFirst: readonly ChatMessageEntry[]): SessionWords & { complete: boolean } => {
  const prompts = foldPromptEntries([...newestFirst].reverse());
  const start = prompts.at(-1);
  const own = prompts.filter(({ info }) => readPromptOrigin(info) === undefined).at(-1);
  const since = start ? newestFirst.slice(0, newestFirst.findIndex(({ info }) => info.id === start.info.id)) : newestFirst;
  const turn = since.filter(({ info }) => info.role === 'assistant').reverse();
  const hasList = newestFirst.some(({ parts }) => parts.some((part) => part.type === 'tool' && isTodoWriteTool(part.tool)));
  const { text, isError } = lastReply(turn);
  return {
    asked: own ? promptTextOf(own) : '',
    said: saidIn(since),
    reply: text,
    replyIsError: isError,
    turnEnded: turnEndOf(turn) !== null,
    totals: start ? totalsOf(turn) : null,
    steps: stepsOfTurn(turn),
    complete: start !== undefined && (own !== undefined || hasList),
  };
};
