import React from 'react';
import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { useOnDurationTick } from '@/hooks/useDurationTicker';
import { coversLastHour, readHomeHistory, type HomeEvent, type HomeHistory } from '@/lib/home/homeActivity';
import { mergeNewest } from '@/lib/home/homeReading';
import type { HomeEntry } from '@/lib/home/homeSections';
import { opencodeClient } from '@/lib/opencode/client';
import type { Session } from '@/lib/opencode/model';
import { captureRuntimeInstance } from '@/lib/runtime-switch';
import { readSessionWords, type SessionTotals, type SessionWords } from '@/lib/sessionCard/words';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';

const READ_AT_ONCE = 4;
const MESSAGES_READ = 40;
const MAX_MESSAGES = 200;
const REREAD_AFTER_MS = 15_000;

type Known = { words: SessionWords; history: HomeHistory; entries: ChatMessageEntry[] };
type Shown = { words: ReadonlyMap<string, SessionWords>; histories: ReadonlyMap<string, HomeHistory>; failed: ReadonlySet<string> };
const NO_SESSIONS: ReadonlySet<string> = new Set();
type Read = { pending: boolean; at: number; updated: number | null; known?: Known };

const sameTotals = (left: SessionTotals | null, right: SessionTotals | null): boolean => (
  left === right || (left !== null && right !== null
    && left.steps === right.steps && left.files === right.files && left.additions === right.additions && left.deletions === right.deletions)
);

const sameWords = (left: SessionWords, right: SessionWords): boolean => (
  left.said === right.said && left.asked === right.asked && left.reply === right.reply && left.replyIsError === right.replyIsError
  && left.turnEnded === right.turnEnded && sameTotals(left.totals, right.totals) && left.steps.length === right.steps.length
  && left.steps.every(({ partID, path, title }, index) => partID === right.steps[index].partID && path === right.steps[index].path && title === right.steps[index].title)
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
    const { complete, ...words } = readSessionWords(entries);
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
  const [shown, setShown] = React.useState<Shown>({ words: new Map(), histories: new Map(), failed: NO_SESSIONS });
  const entriesRef = React.useRef(entries);
  const readsRef = React.useRef(new Map<string, Read>());
  const mountedRef = React.useRef(true);

  const readDue = React.useCallback(() => {
    const reads = readsRef.current;
    const now = Date.now();
    let free = READ_AT_ONCE - [...reads.values()].filter((read) => read.pending).length;
    for (const { session, state: { look } } of entriesRef.current) {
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
          const isSame = before !== undefined && sameWords(before, next.words);
          const isSameHistory = history !== undefined && sameHistory(history, next.history);
          if (isSame && isSameHistory) return shown;
          return {
            words: isSame ? shown.words : new Map(shown.words).set(session.id, next.words),
            histories: isSameHistory ? shown.histories : new Map(shown.histories).set(session.id, next.history),
            failed: shown.failed.has(session.id) ? new Set([...shown.failed].filter((id) => id !== session.id)) : shown.failed,
          };
        });
      }, () => {
        reads.set(session.id, { pending: false, at: now, updated: null, known });
        if (!known && isCurrent()) setShown((shown) => (shown.failed.has(session.id) ? shown : { ...shown, failed: new Set(shown.failed).add(session.id) }));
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
