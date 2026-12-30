import React from 'react';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { useOnDurationTick } from '@/hooks/useDurationTicker';
import { coversLastHour, readHomeHistory, type HomeEvent, type HomeHistory } from '@/lib/home/homeActivity';
import { mergeNewest, readHomeWords } from '@/lib/home/homeReading';
import type { HomeEntry } from '@/lib/home/homeSections';
import type { HomeTotals, HomeWords } from '@/lib/home/homeTask';
import { opencodeClient } from '@/lib/opencode/client';
import type { Session } from '@/lib/opencode/model';
import { captureRuntimeInstance } from '@/lib/runtime-switch';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';

const READ_AT_ONCE = 4;
const MESSAGES_READ = 40;
const MAX_MESSAGES = 200;
const REREAD_AFTER_MS = 15_000;

type Known = { words: HomeWords; history: HomeHistory; entries: ChatMessageEntry[] };
type Shown = { words: ReadonlyMap<string, HomeWords>; histories: ReadonlyMap<string, HomeHistory> };
type Read = { pending: boolean; at: number; updated: number | null; known?: Known };

const sameTotals = (left: HomeTotals | null, right: HomeTotals | null): boolean => (
  left === right || (left !== null && right !== null
    && left.steps === right.steps && left.files === right.files && left.additions === right.additions && left.deletions === right.deletions)
);

const eventKey = ({ id, at, isLastTurn }: HomeEvent) => `${id}@${at}${isLastTurn ? '' : '+'}`;
const sameHistory = (left: HomeHistory, right: HomeHistory): boolean => (
  left.oldest === right.oldest && left.reachesStart === right.reachesStart && left.edited.length === right.edited.length
  && left.edited.at(-1)?.at === right.edited.at(-1)?.at
  && left.events.length === right.events.length && left.events.every((event, index) => eventKey(event) === eventKey(right.events[index]))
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
    const isLastPage = !next || next === cursor;
    const reachesStart = (isLastPage && !reachedKnown) || (reachedKnown && before?.history.reachesStart === true);
    const isEnough = complete && coversLastHour({ oldest: entries.at(-1)?.info.time.created ?? Infinity, reachesStart }, Date.now());
    if (isEnough || reachedKnown || entries.length >= MAX_MESSAGES || isLastPage || !isCurrent()) {
      const kept = entries.slice(0, MAX_MESSAGES);
      return { words, entries: kept, history: readHomeHistory(kept, reachesStart && kept.length === entries.length) };
    }
    cursor = next;
  }
};

export function useLastWords(entries: readonly HomeEntry[]): Shown {
  const [shown, setShown] = React.useState<Shown>({ words: new Map(), histories: new Map() });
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
        setShown((shown) => {
          const before = shown.words.get(session.id);
          const history = shown.histories.get(session.id);
          const isSame = before?.said === next.words.said && before.asked === next.words.asked && sameTotals(before.totals, next.words.totals);
          const isSameHistory = history !== undefined && sameHistory(history, next.history);
          if (isSame && isSameHistory) return shown;
          return {
            words: isSame ? shown.words : new Map(shown.words).set(session.id, next.words),
            histories: isSameHistory ? shown.histories : new Map(shown.histories).set(session.id, next.history),
          };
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
  return shown;
}
