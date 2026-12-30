import type { Session } from '@/lib/opencode/model';
import {
  blockedReason,
  classifyOverviewSession,
  isListedConversation,
  isOverviewFollowed,
  type OverviewActivity,
  type OverviewSessionFacts,
} from '@/lib/overview/overviewModel';
import { isSessionUnread } from '@/sync/session-unread';

export type HomeLook = 'asks' | 'failed' | 'running' | 'waiting' | 'stopped';
export type HomeEntry = {
  session: Session;
  look: HomeLook;
  activity: OverviewActivity | null;
  unread: boolean;
  pullRequest: 'checks' | 'conflict' | null;
};
export type HomeSections = { needsYou: HomeEntry[]; running: HomeEntry[]; waiting: HomeEntry[]; recent: HomeEntry[] };
export type HomeCards = { needsYou: HomeEntry[]; active: HomeEntry[]; recent: HomeEntry[] };

const MAX_RECENT = 50;
const RECENT_CARD_FOR_MS = 2 * 60 * 60 * 1000;
const RECENT_CARDS = 8;

export const isHomeFollowed = (session: Session, now: number): boolean => isOverviewFollowed(session, { workEnabled: false, now });

export function buildHomeSections(facts: readonly OverviewSessionFacts[], now: number): HomeSections {
  const sections: HomeSections = { needsYou: [], running: [], waiting: [], recent: [] };
  const newestFirst = facts
    .filter(({ session }) => isListedConversation(session))
    .sort((left, right) => right.session.time.updated - left.session.time.updated);
  for (const entry of newestFirst) {
    const { session, activity } = entry;
    const row = classifyOverviewSession({ ...entry, prs: [] }, { workEnabled: false, doneHintEnabled: false, now });
    const shared = { session, activity, unread: isSessionUnread(session), pullRequest: blockedReason(entry.prs)?.reason ?? null };
    if (row?.section === 'waiting' && row.reason !== 'finished') {
      sections.needsYou.push({ ...shared, look: row.reason === 'error' ? 'failed' : 'asks' });
    } else if (row?.section === 'running') {
      if (row.activity === 'running') sections.running.push({ ...shared, look: 'running' });
      else sections.waiting.push({ ...shared, look: 'waiting' });
    } else if (sections.recent.length < MAX_RECENT) {
      sections.recent.push({ ...shared, look: 'stopped' });
    }
  }
  return sections;
}

export function pickHomeCards({ needsYou, running, waiting, recent }: HomeSections, now: number): HomeCards {
  const active = [...running, ...waiting];
  const justFinished = recent.filter(({ session }) => now - session.time.updated < RECENT_CARD_FOR_MS);
  const nothingElse = needsYou.length === 0 && active.length === 0 && justFinished.length === 0;
  return { needsYou, active, recent: (nothingElse ? recent : justFinished).slice(0, RECENT_CARDS) };
}

/** Everyone already on screen keeps their place, and newcomers go last. */
export const inHeldOrder = (held: readonly string[], entries: readonly HomeEntry[]): HomeEntry[] => {
  const left = new Map(entries.map((entry) => [entry.session.id, entry]));
  const kept = held.flatMap((id) => {
    const entry = left.get(id);
    left.delete(id);
    return entry ? [entry] : [];
  });
  return [...kept, ...left.values()];
};
