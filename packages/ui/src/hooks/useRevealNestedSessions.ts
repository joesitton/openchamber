import React from 'react';
import { z } from 'zod';
import type { Session } from '@/lib/opencode/model';
import { isOperatorChildSession } from '@/lib/sessionOperatorChild';
import { resolveSessionNestingParentId } from '@/lib/sessionWorkLineage';
import { isListedChildSession } from '@/components/session/sidebar/listedChildren';
import { sessionExpansionKey, type SessionSidebarRenderContext } from '@/components/session/sidebar/sessionSidebarRowModel';
import { useSessionUIStore } from '@/sync/session-ui-store';

const JUST_STARTED_MS = 60_000;
export const NESTED_CONTEXTS = ['project', 'timeline-mixed', 'mixed-compact', 'tree-chat'] as const satisfies readonly SessionSidebarRenderContext[];
const REVEALED_STORAGE_KEY = 'oc.sessions.revealedNested.v1';

const revealedSchema = z.object({ openId: z.string().nullable(), started: z.array(z.tuple([z.string(), z.number()])) });
type Revealed = { openId: string | null; started: Map<string, number> };

const readRevealed = (): Revealed => {
  try {
    const parsed = revealedSchema.safeParse(JSON.parse(globalThis.localStorage.getItem(REVEALED_STORAGE_KEY) ?? 'null'));
    if (parsed.success) return { openId: parsed.data.openId, started: new Map(parsed.data.started) };
  } catch {
    return { openId: null, started: new Map() };
  }
  return { openId: null, started: new Map() };
};

const saveRevealed = ({ openId, started }: Revealed): void => {
  try {
    globalThis.localStorage.setItem(REVEALED_STORAGE_KEY, JSON.stringify({ openId, started: [...started] }));
  } catch {
    return;
  }
};

const ancestorsOf = (sessionId: string, sessionById: ReadonlyMap<string, Session>) => {
  const ids = new Set<string>();
  let current = sessionById.get(sessionId);
  while (current) {
    const parentId = resolveSessionNestingParentId(current, (id) => sessionById.get(id));
    if (!parentId || parentId === sessionId || ids.has(parentId)) return { ids, complete: true };
    ids.add(parentId);
    current = sessionById.get(parentId);
  }
  return { ids, complete: false };
};

export const nestedExpansionKeys = (parentIds: readonly string[]): string[] => (
  parentIds.flatMap((id) => NESTED_CONTEXTS.map((context) => sessionExpansionKey(context, false, id)))
);

export const useRevealNestedSessions = ({ openNestedSessionId, nestedSessionIds, sessionById, expandParents }: {
  openNestedSessionId: string | null;
  nestedSessionIds: ReadonlySet<string>;
  sessionById: ReadonlyMap<string, Session>;
  expandParents: (keys: readonly string[]) => void;
}): void => {
  const [revealed] = React.useState(readRevealed);
  const handledIds = React.useRef(new Set(revealed.started.keys()));
  const unfoldedFor = React.useRef(new Map<string, Set<string>>());

  const unfold = React.useCallback((reason: 'open' | 'start', sessionId: string): boolean => {
    const { ids, complete } = ancestorsOf(sessionId, sessionById);
    const key = `${reason}:${sessionId}`;
    const unfolded = unfoldedFor.current.get(key) ?? new Set<string>();
    const fresh = [...ids].filter((id) => !unfolded.has(id));
    if (complete) unfoldedFor.current.delete(key);
    else unfoldedFor.current.set(key, new Set([...unfolded, ...fresh]));
    if (fresh.length > 0) expandParents(nestedExpansionKeys(fresh));
    return complete;
  }, [expandParents, sessionById]);

  React.useEffect(() => {
    let sawOpen = false;
    const follow = (sessionId: string | null): void => {
      if (sessionId) sawOpen = true;
      else if (!sawOpen) return;
      if (revealed.openId === null || revealed.openId === sessionId) return;
      revealed.openId = null;
      saveRevealed(revealed);
    };
    follow(useSessionUIStore.getState().currentSessionId);
    return useSessionUIStore.subscribe((state, previous) => {
      if (state.currentSessionId === previous.currentSessionId) return;
      unfoldedFor.current.delete(`open:${previous.currentSessionId}`);
      follow(state.currentSessionId);
    });
  }, [revealed]);

  React.useEffect(() => {
    if (!openNestedSessionId || openNestedSessionId === revealed.openId || !unfold('open', openNestedSessionId)) return;
    revealed.openId = openNestedSessionId;
    saveRevealed(revealed);
  }, [openNestedSessionId, revealed, unfold]);

  React.useEffect(() => {
    const startedAfter = Date.now() - JUST_STARTED_MS;
    let started = false;
    for (const id of nestedSessionIds) {
      if (handledIds.current.has(id)) continue;
      const session = sessionById.get(id);
      if (!session) continue;
      const related = isOperatorChildSession(session) || isListedChildSession(session, false);
      const justStarted = related && session.time.created >= startedAfter && !session.time.archived;
      if (justStarted && !unfold('start', id)) continue;
      handledIds.current.add(id);
      if (!justStarted) continue;
      revealed.started.set(id, session.time.created);
      started = true;
    }
    if (!started) return;
    for (const [id, created] of revealed.started) if (created < startedAfter) revealed.started.delete(id);
    saveRevealed(revealed);
  }, [nestedSessionIds, revealed, sessionById, unfold]);
};
