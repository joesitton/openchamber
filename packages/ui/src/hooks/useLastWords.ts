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
const REREAD_AFTER_MS = 15_000;

type Read = { pending: boolean; at: number; updated: number | null };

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

const askedIn = (newestFirst: readonly ChatMessageEntry[]): string => {
  const listedAt = newestFirst.findIndex(({ parts }) => parts.some((part) => part.type === 'tool' && isTodoWriteTool(part.tool)));
  const sinceList = listedAt === -1 ? newestFirst : newestFirst.slice(0, listedAt);
  const own = foldPromptEntries([...sinceList].reverse()).filter(({ info }) => readPromptOrigin(info) === undefined).at(-1);
  if (!own) return '';
  const text = normalizeUserDisplayParts(own.parts, readSourceControlProvider).flatMap((part) => (part.type === 'text' ? [part.text] : []));
  return markdownToPlainText(text.join('\n')).replace(/\s+/g, ' ').trim();
};

const readWords = async (session: Session): Promise<HomeWords> => {
  const { items } = await opencodeClient.getSessionMessages(
    session.id, { limit: MESSAGES_READ, order: 'desc', partShells: true }, resolveGlobalSessionDirectory(session),
  );
  const newestFirst = [...items].sort((left, right) => right.info.time.created - left.info.time.created);
  return { said: saidIn(newestFirst), asked: askedIn(newestFirst) };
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
      reads.set(session.id, { pending: true, at: now, updated: null });
      const isCurrent = captureRuntimeInstance();
      void readWords(session).then((next) => {
        reads.set(session.id, { pending: false, at: now, updated: session.time.updated });
        if (!mountedRef.current || !isCurrent()) return;
        setWords((known) => {
          const before = known.get(session.id);
          return before?.said === next.said && before.asked === next.asked ? known : new Map(known).set(session.id, next);
        });
      }, () => {
        reads.set(session.id, { pending: false, at: now, updated: null });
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
