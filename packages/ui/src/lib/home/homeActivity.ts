import { z } from 'zod';
import { foldPromptEntries } from '@/components/chat/lib/promptPreviews';
import { summarizeLiveActivity } from '@/components/chat/lib/turns/liveActivitySummary';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { normalizeUserDisplayParts } from '@/components/chat/message/normalizeUserDisplayParts';
import { markdownToPlainText } from '@/lib/markdownText';
import { readPromptOrigin } from '@/lib/opencode/prompt-origin';
import { isQuestionTool, isShellTool } from '@/lib/opencode/tools';
import { readSourceControlProvider } from '@/lib/source-control/providers/registry';
import type { HomeEntry } from './homeSections';
import { lastWordsOf } from './lastWords';

const HOUR_MS = 60 * 60 * 1000;
const MAX_EVENTS = 60;
const MAX_TEXT = 200;

const COMMITS = /(^|[;&|\n]\s*)git (-C \S+ )?commit\b/;
const questionInput = z.object({ questions: z.tuple([z.object({ question: z.string() })]).rest(z.unknown()) });
const shellInput = z.object({ command: z.string(), description: z.string().optional() });

export type HomeEventKind = 'you' | 'agent' | 'asked' | 'committed' | 'finished' | 'failed' | 'asks';
export type HomeEvent = { id: string; kind: HomeEventKind; at: number; text: string; took?: number; isLastTurn?: boolean };
export type HomeEditedFile = { path: string; at: number };
export type HomeHistory = { events: HomeEvent[]; edited: HomeEditedFile[]; oldest: number; reachesStart: boolean };

const asLine = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);

export const promptTextOf = ({ parts }: ChatMessageEntry): string => asLine(markdownToPlainText(
  normalizeUserDisplayParts(parts, readSourceControlProvider).flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n'),
));

const endOf = (turn: readonly ChatMessageEntry[]): number | null => {
  const last = turn.at(-1)?.info;
  return last?.role === 'assistant' && last.finish !== 'tool-calls' ? last.time.completed ?? null : null;
};

const saidIn = (turn: readonly ChatMessageEntry[]): string => {
  for (const { parts } of [...turn].reverse()) {
    for (const part of [...parts].reverse()) {
      const words = part.type === 'text' ? lastWordsOf(part.text) : '';
      if (words) return asLine(words);
    }
  }
  return '';
};

export function readHomeHistory(newestFirst: readonly ChatMessageEntry[], reachesStart: boolean): HomeHistory {
  const entries = [...newestFirst].reverse();
  const prompts = foldPromptEntries(entries);
  const events: HomeEvent[] = [];
  prompts.forEach((prompt, index) => {
    const next = prompts[index + 1];
    const { id, time: { created } } = prompt.info;
    const turn = entries.filter(({ info }) => info.role === 'assistant' && info.time.created >= created && (!next || info.time.created < next.info.time.created));
    events.push({ id, kind: readPromptOrigin(prompt.info) ? 'agent' : 'you', at: created, text: promptTextOf(prompt) });
    const end = endOf(turn);
    if (end !== null) events.push({ id: `${id}:end`, kind: 'finished', at: end, text: saidIn(turn), took: end - created, isLastTurn: !next });
  });
  const edited: HomeEditedFile[] = [];
  for (const entry of entries) {
    const { id, role, time: { created } } = entry.info;
    if (role !== 'assistant') continue;
    for (const part of entry.parts) {
      if (part.type !== 'tool' || part.state.status !== 'completed') continue;
      const { input, time } = part.state;
      if (isQuestionTool(part.tool)) {
        events.push({ id: `${id}:${part.id}`, kind: 'asked', at: time.start, text: asLine(questionInput.safeParse(input).data?.questions[0].question ?? '') });
      } else if (isShellTool(part.tool)) {
        const shell = shellInput.safeParse(input).data;
        if (shell && COMMITS.test(shell.command)) events.push({ id: `${id}:${part.id}`, kind: 'committed', at: time.end, text: asLine(shell.description ?? '') });
      }
    }
    for (const { path } of summarizeLiveActivity([entry]).changedFiles) edited.push({ path, at: created });
  }
  return { events, edited, oldest: entries[0]?.info.time.created ?? Infinity, reachesStart };
}

export const coversLastHour = ({ oldest, reachesStart }: Pick<HomeHistory, 'oldest' | 'reachesStart'>, now: number): boolean => reachesStart || oldest <= now - HOUR_MS;

export type HomeEditedCount = { count: number; atLeast: boolean };

export function countEditedFiles(histories: Iterable<HomeHistory>, now: number): HomeEditedCount {
  const paths = new Set<string>();
  let atLeast = false;
  for (const history of histories) {
    for (const { path, at } of history.edited) if (at > now - HOUR_MS) paths.add(path);
    if (!coversLastHour(history, now)) atLeast = true;
  }
  return { count: paths.size, atLeast };
}

export type HomeActivityItem = HomeEvent & { entry: HomeEntry };

export function buildHomeActivity(
  entries: readonly HomeEntry[], histories: ReadonlyMap<string, HomeHistory>, questionOf: (entry: HomeEntry) => string,
): HomeActivityItem[] {
  return entries.flatMap((entry): HomeActivityItem[] => {
    const { session, look } = entry;
    const isOver = look === 'stopped' || look === 'failed';
    const items = (histories.get(session.id)?.events ?? [])
      .filter(({ isLastTurn }) => !isLastTurn || isOver || look === 'asks')
      .map((event): HomeActivityItem => ({ ...event, kind: event.isLastTurn && look === 'failed' ? 'failed' : event.kind, entry }));
    if (look === 'asks') items.push({ id: `${session.id}:asks`, kind: 'asks', at: session.time.updated, text: questionOf(entry), entry });
    return items;
  }).sort((left, right) => right.at - left.at).slice(0, MAX_EVENTS);
}
