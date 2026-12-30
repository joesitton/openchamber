import React from 'react';
import { foldPromptEntries } from '@/components/chat/lib/promptPreviews';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { normalizeUserDisplayParts } from '@/components/chat/message/normalizeUserDisplayParts';
import { useOnDurationTick } from '@/hooks/useDurationTicker';
import type { HomeEntry } from '@/lib/home/homeSections';
import type { HomeWords } from '@/lib/home/homeTask';
import { lastWordsOf } from '@/lib/home/lastWords';
import { markdownToPlainText } from '@/lib/markdownText';
import { opencodeClient } from '@/lib/opencode/client';
import type { Session } from '@/lib/opencode/model';
import { readPromptOrigin } from '@/lib/opencode/prompt-origin';
import { isTodoWriteTool } from '@/lib/opencode/tools';
import { captureRuntimeInstance } from '@/lib/runtime-switch';
import { readSourceControlProvider } from '@/lib/source-control/providers/registry';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';

const READ_AT_ONCE = 4;
const MESSAGES_READ = 8;
const MAX_PAGES = 25;
const REREAD_AFTER_MS = 15_000;

type Read = { pending: boolean; at: number; updated: number | null; known?: Known };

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

const askedIn = (newestFirst: readonly ChatMessageEntry[]): string | null => {
  const listedAt = newestFirst.findIndex(({ parts }) => parts.some((part) => part.type === 'tool' && isTodoWriteTool(part.tool)));
  const sinceList = listedAt === -1 ? newestFirst : newestFirst.slice(0, listedAt);
  const own = foldPromptEntries([...sinceList].reverse()).filter(({ info }) => readPromptOrigin(info) === undefined).at(-1);
  if (!own) return listedAt === -1 ? null : '';
  const text = normalizeUserDisplayParts(own.parts, readSourceControlProvider).flatMap((part) => (part.type === 'text' ? [part.text] : []));
  return markdownToPlainText(text.join('\n')).replace(/\s+/g, ' ').trim();
};

type Known = { words: HomeWords; newestId: string | undefined };

const readWords = async (session: Session, before: Known | undefined, isCurrent: () => boolean): Promise<Known> => {
  let newestFirst: ChatMessageEntry[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { items, cursor: { next } } = await opencodeClient.getSessionMessages(
      session.id, cursor ? { cursor, partShells: true } : { limit: MESSAGES_READ, order: 'desc', partShells: true }, resolveGlobalSessionDirectory(session),
    );
    newestFirst = [...newestFirst, ...items].sort((left, right) => right.info.time.created - left.info.time.created);
    const asked = askedIn(newestFirst);
    const reachedKnown = before?.newestId !== undefined && items.some(({ info }) => info.id === before.newestId);
    if (asked !== null || reachedKnown || !next || next === cursor || !isCurrent()) {
      return { words: { said: saidIn(newestFirst), asked: asked ?? (reachedKnown ? before.words.asked : '') }, newestId: newestFirst[0]?.info.id };
    }
    cursor = next;
  }
  return { words: { said: saidIn(newestFirst), asked: '' }, newestId: newestFirst[0]?.info.id };
};

export function useLastWords(entries: readonly HomeEntry[]): ReadonlyMap<string, HomeWords> {
  const [words, setWords] = React.useState<ReadonlyMap<string, HomeWords>>(new Map());
  const entriesRef = React.useRef(entries);
  const readsRef = React.useRef(new Map<string, Read>());
  const mountedRef = React.useRef(true);

  const readDue = React.useCallback(() => {
    const reads = readsRef.current;
    const now = Date.now();
    let free = READ_AT_ONCE - [...reads.values()].filter((read) => read.pending).length;
    for (const { session, look } of entriesRef.current) {
      if (free <= 0) return;
      const read = reads.get(session.id);
      const isStale = !read || (!read.pending && (
        look === 'running' || read.updated === null
          ? now - read.at >= REREAD_AFTER_MS
          : read.updated !== session.time.updated
      ));
      if (!isStale) continue;
      free -= 1;
      const known = read?.known;
      reads.set(session.id, { pending: true, at: now, updated: null, known });
      const isSameRuntime = captureRuntimeInstance();
      const isCurrent = () => mountedRef.current && isSameRuntime();
      void readWords(session, known, isCurrent).then((next) => {
        if (!isCurrent()) {
          reads.set(session.id, { pending: false, at: now, updated: null });
          return;
        }
        reads.set(session.id, { pending: false, at: now, updated: session.time.updated, known: next });
        setWords((shown) => {
          const before = shown.get(session.id);
          return before?.said === next.words.said && before.asked === next.words.asked ? shown : new Map(shown).set(session.id, next.words);
        });
      }, () => {
        reads.set(session.id, { pending: false, at: now, updated: null, known });
      }).then(() => { if (mountedRef.current) readDue(); });
    }
  }, []);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);
  React.useEffect(() => {
    entriesRef.current = entries;
    readDue();
  }, [entries, readDue]);
  useOnDurationTick(true, readDue);
  return words;
}
