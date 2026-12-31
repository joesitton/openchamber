import type { Session } from '@/lib/opencode/model';
import {
  classifyOverviewSession,
  isListedConversation,
  isOverviewFollowed,
  type OverviewSessionFacts,
} from '@/lib/overview/overviewModel';
import { sessionCardPullOf, type SessionCardPull } from '@/lib/sessionCard/pull';
import { sessionCardStateOf, type SessionCardState } from '@/lib/sessionCard/state';
import { isSessionUnread } from '@/sync/session-unread';

export type HomeEntry = { session: Session; state: SessionCardState; pull: SessionCardPull | null };
export type HomeSections = { needsYou: HomeEntry[]; running: HomeEntry[]; waiting: HomeEntry[]; recent: HomeEntry[] };
export type HomeCards = { needsYou: HomeEntry[]; active: HomeEntry[]; recent: HomeEntry[] };

const MAX_RECENT = 50;
const HOUR_MS = 60 * 60 * 1000;

export const isHomeFollowed = (session: Session, now: number): boolean => isOverviewFollowed(session, { workEnabled: false, now });

const STARTING_MS = 60 * 1000;
const NONE: ReadonlyMap<string, number> = new Map();

const isStarting = (session: Session, sentAt: number | undefined, now: number): boolean => (
  sentAt !== undefined && now - sentAt < STARTING_MS && (session.time.idle ?? 0) < sentAt
);

export function buildHomeSections(facts: readonly OverviewSessionFacts[], now: number, sentAt: ReadonlyMap<string, number> = NONE): HomeSections {
  const sections: HomeSections = { needsYou: [], running: [], waiting: [], recent: [] };
  const newestFirst = facts
    .filter(({ session }) => isListedConversation(session))
    .sort((left, right) => right.session.time.updated - left.session.time.updated);
  for (const entry of newestFirst) {
    const { session, blocking } = entry;
    const row = classifyOverviewSession({ ...entry, prs: [] }, { workEnabled: false, doneHintEnabled: false, now });
    const needsYou = row?.section === 'waiting' && row.reason !== 'finished';
    const starts = !needsYou && row?.section !== 'running' && isStarting(session, sentAt.get(session.id), now);
    const activity = starts ? 'running' : entry.activity;
    const state = sessionCardStateOf(session, { blocking, activity, unread: isSessionUnread(session) });
    const card = { session, state, pull: sessionCardPullOf(entry.prs) };
    if (needsYou) sections.needsYou.push(card);
    else if (activity === 'running') sections.running.push(card);
    else if (activity) sections.waiting.push(card);
    else if (sections.recent.length < MAX_RECENT) {
      sections.recent.push(state.look === 'asks' ? { ...card, state: { ...state, look: 'stopped', request: null } } : card);
    }
  }
  return sections;
}

export function pickHomeCards({ needsYou, running, waiting, recent }: HomeSections, now: number, recentHours: number): HomeCards {
  const justFinished = recent.filter(({ session }) => now - session.time.updated < recentHours * HOUR_MS);
  return { needsYou, active: [...running, ...waiting], recent: justFinished };
}

export const pickRowCards = ({ needsYou, active, recent }: HomeCards): HomeEntry[] => [...needsYou, ...active, ...recent];

export const inHeldOrder = (held: readonly string[], entries: readonly HomeEntry[]): HomeEntry[] => {
  const left = new Map(entries.map((entry) => [entry.session.id, entry]));
  const kept = held.flatMap((id) => {
    const entry = left.get(id);
    left.delete(id);
    return entry ? [entry] : [];
  });
  return [...kept, ...left.values()];
};
