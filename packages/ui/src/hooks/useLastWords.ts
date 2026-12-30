import React from 'react';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { useOnDurationTick } from '@/hooks/useDurationTicker';
import { mergeNewest, readHomeWords } from '@/lib/home/homeReading';
import type { HomeEntry } from '@/lib/home/homeSections';
import type { HomeTotals, HomeWords } from '@/lib/home/homeTask';
import { opencodeClient } from '@/lib/opencode/client';
import type { Session } from '@/lib/opencode/model';
import { captureRuntimeInstance } from '@/lib/runtime-switch';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';

const READ_AT_ONCE = 4;
const MESSAGES_READ = 20;
const MAX_MESSAGES = 200;
const REREAD_AFTER_MS = 15_000;

type Known = { words: HomeWords; entries: ChatMessageEntry[] };
type Read = { pending: boolean; at: number; updated: number | null; known?: Known };

const sameTotals = (left: HomeTotals | null, right: HomeTotals | null): boolean => (
  left === right || (left !== null && right !== null
    && left.steps === right.steps && left.files === right.files && left.additions === right.additions && left.deletions === right.deletions)
);

const readKnown = async (session: Session, before: Known | undefined, isCurrent: () => boolean): Promise<Known> => {
  const known = before?.entries ?? [];
  let entries: ChatMessageEntry[] = [];
  let cursor: string | undefined;
  while (true) {
    const { items, cursor: { next } } = await opencodeClient.getSessionMessages(
      session.id, cursor ? { cursor, partShells: true } : { limit: MESSAGES_READ, order: 'desc', partShells: true }, resolveGlobalSessionDirectory(session),
    );
    entries = mergeNewest(items, entries);
    const reachedKnown = known.length > 0 && items.some(({ info }) => info.id === known[0].info.id);
    if (reachedKnown) entries = mergeNewest(entries, known);
    const { complete, ...words } = readHomeWords(entries);
    if (complete || reachedKnown || entries.length >= MAX_MESSAGES || !next || next === cursor || !isCurrent()) {
      return { words, entries: entries.slice(0, MAX_MESSAGES) };
    }
    cursor = next;
  }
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
      void readKnown(session, known, isCurrent).then((next) => {
        if (!isCurrent()) {
          reads.set(session.id, { pending: false, at: now, updated: null });
          return;
        }
        reads.set(session.id, { pending: false, at: now, updated: session.time.updated, known: next });
        setWords((shown) => {
          const before = shown.get(session.id);
          const isSame = before?.said === next.words.said && before.asked === next.words.asked && sameTotals(before.totals, next.words.totals);
          return isSame ? shown : new Map(shown).set(session.id, next.words);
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
