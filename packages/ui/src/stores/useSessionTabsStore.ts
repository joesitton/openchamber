import { z } from 'zod';
import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

import { createDeferredSafeJSONStorage } from '@/stores/utils/safeStorage';

interface SessionTabsStore {
  tabIds: string[];
  previewTabId: string | null;
  scope: string;
  sets: Record<string, SessionTabSet>;
  pinOnOpenIds: string[];
  startedBy: Record<string, string>;
  closed: ClosedSessionTab[];

  ensureTab: (sessionId: string, slotIds?: readonly string[]) => void;
  pinTab: (sessionId: string) => void;
  closeTab: (sessionId: string) => void;
  closeOtherTabs: (sessionId: string, among?: readonly string[]) => void;
  reopenTab: (sessionId: string) => void;
  reorderTabs: (activeId: string, overId: string) => void;
  removeTabs: (sessionIds: readonly string[], runtimeKey?: string) => void;
  followSessionMove: (sessionId: string, scope: string, scopePrefix: string, seed: () => readonly string[] | null) => void;
  addStartedTab: (sessionId: string, starterId: string, scope: string, seed: () => readonly string[] | null) => void;
  enterScope: (scope: string, seed: () => readonly string[]) => void;
}

type SessionTabSet = { tabIds: string[]; previewTabId: string | null };

type ClosedSessionTab = { id: string; index: number; scope: string };

export const GLOBAL_SESSION_TAB_SCOPE = 'global';

const MAX_SEEDED_SESSION_TABS = 10;
const MAX_STORED_SCOPES = 40;
const MAX_CLOSED_SESSION_TABS = 50;

type PersistedSessionTabs = {
  tabIds: string[];
  previewTabId: string | null;
  scope: string;
  sets: Record<string, SessionTabSet>;
  closed: ClosedSessionTab[];
};

const tabSetSchema = z.object({ tabIds: z.array(z.string()), previewTabId: z.string().nullable() });
const closedTabSchema = z.object({ id: z.string(), index: z.number(), scope: z.string() });
const persistedSchema = z.object({
  tabIds: z.array(z.string()).catch([]),
  previewTabId: z.string().nullable().catch(null),
  scope: z.string().catch(GLOBAL_SESSION_TAB_SCOPE),
  sets: z.record(z.string(), tabSetSchema).catch({}),
  closed: z.array(closedTabSchema).catch([]),
});

const withClosedTabs = (
  { closed, tabIds, scope }: Pick<SessionTabsStore, 'closed' | 'tabIds' | 'scope'>,
  isClosing: (sessionId: string) => boolean,
): ClosedSessionTab[] => {
  const added = tabIds.flatMap((id, index) => (isClosing(id) ? [{ id, index, scope }] : []));
  const kept = closed.filter((entry) => entry.scope !== scope || !isClosing(entry.id));
  return [...added, ...kept].slice(0, MAX_CLOSED_SESSION_TABS);
};

export const closedSessionTabIds = ({ closed, scope, tabIds }: Pick<SessionTabsStore, 'closed' | 'scope' | 'tabIds'>): string[] => (
  closed.flatMap((entry) => (entry.scope === scope && !tabIds.includes(entry.id) ? [entry.id] : []))
);

const descendsFrom = (startedBy: Readonly<Record<string, string>>, sessionId: string, starterId: string): boolean => {
  const seen = new Set<string>();
  for (let id = startedBy[sessionId]; id && !seen.has(id); id = startedBy[id]) {
    if (id === starterId) return true;
    seen.add(id);
  }
  return false;
};

export const useSessionTabsStore = create<SessionTabsStore>()(
  devtools(
    persist(
      (set, get) => ({
        tabIds: [],
        previewTabId: null,
        scope: GLOBAL_SESSION_TAB_SCOPE,
        sets: {},
        pinOnOpenIds: [],
        startedBy: {},
        closed: [],

        ensureTab: (sessionId, slotIds) => {
          if (!sessionId) return;
          const { tabIds, previewTabId, pinOnOpenIds, closed, scope } = get();
          const nextClosed = closed.filter((entry) => entry.id !== sessionId || entry.scope !== scope);
          if (nextClosed.length !== closed.length) set({ closed: nextClosed });
          const pinned = pinOnOpenIds.includes(sessionId);
          const nextPinOnOpenIds = pinned ? pinOnOpenIds.filter((id) => id !== sessionId) : pinOnOpenIds;
          if (tabIds.includes(sessionId)) {
            if (pinned) set({ previewTabId: previewTabId === sessionId ? null : previewTabId, pinOnOpenIds: nextPinOnOpenIds });
            return;
          }
          const currentPreview = previewTabId && tabIds.includes(previewTabId) ? previewTabId : null;

          const slot = slotIds && slotIds.length > 0 ? new Set(slotIds) : null;
          const slotIndex = slot ? tabIds.findIndex((id) => slot.has(id)) : -1;
          if (slot && slotIndex >= 0) {
            const next = tabIds.flatMap((id, index) => (index === slotIndex ? [sessionId] : slot.has(id) ? [] : [id]));
            const slotWasPreview = currentPreview !== null && slot.has(currentPreview);
            set({
              tabIds: next,
              previewTabId: slotWasPreview ? (pinned ? null : sessionId) : currentPreview,
              pinOnOpenIds: nextPinOnOpenIds,
            });
            return;
          }

          if (pinned) {
            set({
              tabIds: [...tabIds, sessionId],
              previewTabId: currentPreview,
              pinOnOpenIds: nextPinOnOpenIds,
            });
            return;
          }

          if (currentPreview) {
            set({ tabIds: tabIds.map((id) => (id === currentPreview ? sessionId : id)), previewTabId: sessionId });
            return;
          }
          set({ tabIds: [...tabIds, sessionId], previewTabId: sessionId });
        },

        pinTab: (sessionId) => {
          if (!sessionId) return;
          const { tabIds, previewTabId, pinOnOpenIds } = get();
          if (tabIds.includes(sessionId)) {
            if (previewTabId !== sessionId) return;
            set({ previewTabId: null });
            return;
          }
          if (pinOnOpenIds.includes(sessionId)) return;
          set({ pinOnOpenIds: [...pinOnOpenIds, sessionId] });
        },

        closeTab: (sessionId) => {
          const { tabIds, previewTabId } = get();
          if (!tabIds.includes(sessionId)) return;
          set({
            tabIds: tabIds.filter((id) => id !== sessionId),
            previewTabId: previewTabId === sessionId ? null : previewTabId,
            closed: withClosedTabs(get(), (id) => id === sessionId),
          });
        },

        reopenTab: (sessionId) => {
          const { closed, scope, tabIds } = get();
          const entry = closed.find((candidate) => candidate.id === sessionId && candidate.scope === scope);
          if (!entry) return;
          set({
            tabIds: tabIds.includes(sessionId) ? tabIds : [...tabIds.slice(0, entry.index), sessionId, ...tabIds.slice(entry.index)],
            closed: closed.filter((candidate) => candidate !== entry),
          });
        },

        closeOtherTabs: (sessionId, among) => {
          const { tabIds, previewTabId } = get();
          if (!tabIds.includes(sessionId)) return;
          const closing = new Set(among ?? tabIds);
          const next = tabIds.filter((id) => id === sessionId || !closing.has(id));
          if (next.length === tabIds.length) return;
          set({
            tabIds: next,
            previewTabId: previewTabId && next.includes(previewTabId) ? previewTabId : null,
            closed: withClosedTabs(get(), (id) => id !== sessionId && closing.has(id)),
          });
        },

        reorderTabs: (activeId, overId) => {
          const { tabIds, previewTabId } = get();
          const from = tabIds.indexOf(activeId);
          const to = tabIds.indexOf(overId);
          if (from < 0 || to < 0 || from === to) return;
          const next = [...tabIds];
          next.splice(to, 0, ...next.splice(from, 1));
          const nextPreview = previewTabId === activeId ? null : previewTabId;
          set({ tabIds: next, previewTabId: nextPreview });
        },

        removeTabs: (sessionIds, runtimeKey) => {
          if (sessionIds.length === 0) return;
          const inRuntime = (scope: string) => runtimeKey === undefined || scope === GLOBAL_SESSION_TAB_SCOPE || scope.startsWith(`${runtimeKey}|`);
          const gone = new Set(sessionIds);
          const without = (tabSet: SessionTabSet): SessionTabSet | null => {
            const next = tabSet.tabIds.filter((id) => !gone.has(id));
            if (next.length === tabSet.tabIds.length) return null;
            return { tabIds: next, previewTabId: tabSet.previewTabId && gone.has(tabSet.previewTabId) ? null : tabSet.previewTabId };
          };
          const { scope: shownScope, tabIds, previewTabId, sets, closed } = get();
          const nextClosed = closed.filter((entry) => !gone.has(entry.id) || !inRuntime(entry.scope));
          if (nextClosed.length !== closed.length) set({ closed: nextClosed });
          const shown = inRuntime(shownScope) ? without({ tabIds, previewTabId }) : null;
          let nextSets: Record<string, SessionTabSet> | null = null;
          for (const [scope, tabSet] of Object.entries(sets)) {
            const next = inRuntime(scope) ? without(tabSet) : null;
            if (!next) continue;
            nextSets ??= { ...sets };
            nextSets[scope] = next;
          }
          if (!shown && !nextSets) return;
          set({
            tabIds: shown?.tabIds ?? tabIds,
            previewTabId: shown ? shown.previewTabId : previewTabId,
            sets: nextSets ?? sets,
          });
        },

        followSessionMove: (sessionId, scope, scopePrefix, seed) => {
          const { scope: shownScope, tabIds, previewTabId, sets, closed } = get();
          const nextClosed = closed.filter((entry) => entry.id !== sessionId || entry.scope === scope || !entry.scope.startsWith(scopePrefix));
          if (nextClosed.length !== closed.length) set({ closed: nextClosed });
          const all = { ...sets, [shownScope]: { tabIds, previewTabId } };
          const next: Record<string, SessionTabSet> = {};
          for (const [key, tabSet] of Object.entries(all)) {
            if (key === scope || !key.startsWith(scopePrefix) || !tabSet.tabIds.includes(sessionId)) continue;
            next[key] = {
              tabIds: tabSet.tabIds.filter((id) => id !== sessionId),
              previewTabId: tabSet.previewTabId === sessionId ? null : tabSet.previewTabId,
            };
          }
          if (Object.keys(next).length === 0) return;
          const seeded = all[scope] ? null : seed();
          const seededTabs = seeded ? [...new Set(seeded)] : [];
          const seedLimit = seededTabs.slice(0, MAX_SEEDED_SESSION_TABS).includes(sessionId) ? MAX_SEEDED_SESSION_TABS : MAX_SEEDED_SESSION_TABS - 1;
          const target = all[scope] ?? (seeded ? { tabIds: seededTabs.slice(0, seedLimit), previewTabId: null } : null);
          if (target) {
            next[scope] = target.tabIds.includes(sessionId)
              ? target
              : { tabIds: [...target.tabIds, sessionId], previewTabId: target.previewTabId };
          }
          const { [shownScope]: shown, ...stored } = next;
          set({
            tabIds: shown?.tabIds ?? tabIds,
            previewTabId: shown ? shown.previewTabId : previewTabId,
            sets: { ...sets, ...stored },
          });
        },

        addStartedTab: (sessionId, starterId, scope, seed) => {
          const { scope: shownScope, tabIds, previewTabId, sets, startedBy } = get();
          const stored = scope === shownScope ? { tabIds, previewTabId } : sets[scope];
          const seeded = stored ? null : seed();
          if (!stored && !seeded) return;
          const target: SessionTabSet = stored
            ?? { tabIds: [...new Set(seeded)].filter((id) => id !== sessionId).slice(0, MAX_SEEDED_SESSION_TABS - 1), previewTabId: null };
          const nextTabIds = [...target.tabIds];
          if (!nextTabIds.includes(sessionId)) {
            const starterIndex = nextTabIds.indexOf(starterId);
            let index = starterIndex < 0 ? nextTabIds.length : starterIndex + 1;
            while (index < nextTabIds.length && descendsFrom(startedBy, nextTabIds[index], starterId)) index += 1;
            nextTabIds.splice(index, 0, sessionId);
          }
          const next: SessionTabSet = { tabIds: nextTabIds, previewTabId: target.previewTabId === sessionId ? null : target.previewTabId };
          const nextStartedBy = { ...startedBy, [sessionId]: starterId };
          if (scope === shownScope) set({ ...next, startedBy: nextStartedBy });
          else set({ sets: { ...sets, [scope]: next }, startedBy: nextStartedBy });
        },

        enterScope: (scope, seed) => {
          const { scope: shownScope, tabIds, previewTabId, sets } = get();
          if (scope === shownScope) return;
          const { [scope]: stored, ...others } = sets;
          const kept = Object.entries({ ...others, [shownScope]: { tabIds, previewTabId } });
          const nextSets = Object.fromEntries(kept.slice(Math.max(0, kept.length - MAX_STORED_SCOPES)));
          const next = stored ?? { tabIds: [...new Set(seed())].slice(0, MAX_SEEDED_SESSION_TABS), previewTabId: null };
          set({ scope, tabIds: next.tabIds, previewTabId: next.previewTabId, sets: nextSets });
        },
      }),
      {
        name: 'session-tabs-store',
        version: 1,
        storage: createDeferredSafeJSONStorage<PersistedSessionTabs>(),
        partialize: (state) => ({ tabIds: state.tabIds, previewTabId: state.previewTabId, scope: state.scope, sets: state.sets, closed: state.closed }),
        migrate: (persisted): PersistedSessionTabs => persistedSchema.parse(persisted ?? {}),
      },
    ),
  ),
);
