import React from 'react';

import { useSubagentRows, type SubagentRow } from '@/components/chat/work-status/useSubagentRows';
import { useKeptState } from '@/hooks/useKeptState';
import { useRootSession } from '@/hooks/useRootSession';
import { useSwarmTeam } from '@/hooks/useSwarmTeam';
import type { Message } from '@/lib/opencode/model';
import { useUIStore } from '@/stores/useUIStore';
import { useBackgroundShellsStore } from '@/sync/background-shells';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { collectSessionAndAncestorIds, countActiveSubagents, useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { useDirectorySync } from '@/sync/sync-context';
import type { State } from '@/sync/types';
import { advancePresence, arrangePets, assignLooks, resolvePetState, type PetKind, type PetSet, type PetState, type DressedLook, type Presence } from './petState';

export type StagedPet = TeamPet & { promptedSinceFailure: boolean };
export type PetEnding = 'succeeded' | 'failed' | 'stopped' | 'idle';
export type FinishedPet = TeamPet & { ending: PetEnding };

export type TeamPet = {
  id: string;
  created: number;
  row: SubagentRow;
  look: DressedLook;
  state: PetState | null;
  running: boolean;
  helpers: number;
  waitsFor: readonly string[];
  waitsForIds: readonly string[];
  memberName: string | null;
  cheersWithSwarm: boolean;
};

export type PetStages = ReadonlyMap<string, Presence>;
const VERIFIER = 'verifier';
const NOBODY: Presence = new Map();
export const NO_STAGES: PetStages = new Map();

const idsIn = (joined: string): ReadonlySet<string> => new Set(joined ? joined.split('\n') : []);

export const useAskingIds = (ids: readonly string[]): ReadonlySet<string> => {
  const joined = useGlobalBlockingRequestsStore(React.useCallback((state) => {
    if (state.bySession.size === 0) return '';
    const asking = new Set([...state.bySession.keys()].flatMap((sessionId) => collectSessionAndAncestorIds(sessionId)));
    return ids.filter((id) => asking.has(id)).join('\n');
  }, [ids]));
  return React.useMemo(() => idsIn(joined), [joined]);
};

const endedAt = ({ row: { child } }: TeamPet): number => child.time.idle ?? child.time.updated;

const endingOf = ({ state, row: { child } }: TeamPet): PetEnding => {
  if (child.outcome === 'failed' || (!child.outcome && state === 'failed')) return 'failed';
  if (state === 'idle') return 'idle';
  return child.outcome === 'interrupted' ? 'stopped' : 'succeeded';
};

const listFinished = (team: readonly TeamPet[], presence: Presence): FinishedPet[] => team
  .filter(({ id, state }) => state !== null && !presence.has(id))
  .map((pet) => ({ ...pet, ending: endingOf(pet) }))
  .sort((left, right) => endedAt(right) - endedAt(left) || right.created - left.created);

const listStaged = (team: readonly TeamPet[], presence: Presence, lastPromptId: string | null): StagedPet[] => team.flatMap((pet) => {
  const present = presence.get(pet.id);
  if (!present) return [];
  const { failedAtPrompt } = present;
  return [{ ...pet, promptedSinceFailure: failedAtPrompt !== null && lastPromptId !== null && failedAtPrompt !== lastPromptId }];
});

const isOver = ({ state, promptedSinceFailure }: StagedPet): boolean => state === 'done' || (state === 'failed' && promptedSinceFailure);

const without = (presence: Presence, ids: ReadonlySet<string>): Presence => (
  ids.size === 0 ? presence : new Map([...presence].filter(([id]) => !ids.has(id)))
);

const lastPromptIdOf = (messages: readonly Message[]): string | null => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') return messages[index].id;
  }
  return null;
};

const lookOutsideTeam = (id: string, mainKind: PetKind, set: PetSet): DressedLook | null => {
  const look = assignLooks([{ id, created: 0 }], mainKind, set).get(id);
  return look ? { ...look, hasHat: false } : null;
};

const useLastPromptId = (sessionId: string | null, directory: string | null): string | null => useDirectorySync(
  React.useCallback((state: State) => (
    sessionId ? lastPromptIdOf(state.message[sessionId] ?? []) : null
  ), [sessionId]),
  directory ?? undefined,
);

export const usePetTeam = (sessionId: string | null, directory: string | null, keptStages: React.RefObject<PetStages>, limit: number) => {
  const root = useRootSession(sessionId, directory);
  const rows = useSubagentRows(root.id, root.directory);
  const swarm = useSwarmTeam(rows.length > 0 ? root.id : null, root.directory);
  const lastPromptId = useLastPromptId(root.id, root.directory);
  const mainKind = useUIStore((state) => state.mainPetKind);
  const set = useUIStore((state) => state.petSet);
  const [stages, setStages] = useKeptState(keptStages);

  const joinedIds = rows.map((row) => row.child.id).join('\n');
  const ids = React.useMemo(() => [...idsIn(joinedIds)], [joinedIds]);
  const asking = useAskingIds(ids);
  const joinedHelpers = useGlobalSessionStatusStore(React.useCallback(
    (state) => ids.map((id) => countActiveSubagents(id, state.activeSessionIds)).join(' '), [ids],
  ));
  const withShell = useBackgroundShellsStore(React.useCallback(
    (state) => ids.filter((id) => state.sessionIds.has(id)).join('\n'), [ids],
  ));

  const team = React.useMemo(() => {
    const counts = joinedHelpers.split(' ');
    const helpersOf = new Map(ids.map((id, index) => [id, Number(counts[index])]));
    const inShell = idsIn(withShell);
    const looks = assignLooks(rows.map(({ child }) => ({ id: child.id, created: child.time.created })), mainKind, set);
    const idsByName = new Map([...swarm.members.values()].map(({ name, session }) => [name, session]));
    const isWorking = ({ busy, waitingOnBackground, child: { id } }: SubagentRow) => busy || waitingOnBackground || (helpersOf.get(id) ?? 0) > 0 || inShell.has(id);
    const isSwarmOver = [...swarm.members.values()].every(({ retired, done }) => retired || done)
      && !rows.some((row) => swarm.members.has(row.child.id) && isWorking(row));
    return rows.flatMap((row): TeamPet[] => {
      const { id } = row.child;
      const look = looks.get(id);
      if (!look) return [];
      const member = swarm.members.get(id);
      const running = row.busy && !row.waitingOnBackground;
      const helpers = helpersOf.get(id) ?? 0;
      const state = resolvePetState({
        asksUser: row.blocked || row.asked || asking.has(id),
        running,
        tool: null,
        helpersRunning: helpers > 0,
        shellRunning: inShell.has(id),
        waitingOnBackground: row.waitingOnBackground,
        failed: row.failed,
        done: row.done,
        member: member ? { over: member.retired || isSwarmOver, queued: member.waitsFor.length > 0, blocked: member.blocked } : null,
      });
      const isMembershipOpen = !swarm.answered && state === 'done';
      const waitsFor = member?.waitsFor ?? [];
      return [{
        id, created: row.child.time.created, row, look: { ...look, hasHat: member?.agent === VERIFIER }, state: isMembershipOpen ? null : state, running, helpers,
        waitsFor, waitsForIds: waitsFor.flatMap((name) => idsByName.get(name) ?? []),
        memberName: member?.name ?? null, cheersWithSwarm: member !== undefined && isSwarmOver && state === 'done',
      }];
    });
  }, [asking, mainKind, rows, set, swarm.answered, swarm.members, ids, joinedHelpers, withShell]);

  const before = (root.id ? stages.get(root.id) : undefined) ?? NOBODY;
  const advanced = team.length > 0 ? advancePresence(before, new Map(team.map(({ id, state }) => [id, state])), lastPromptId) : before;
  const inSubagent = sessionId !== null && sessionId !== root.id;
  const ownLook = inSubagent ? team.find(({ id }) => id === sessionId)?.look ?? lookOutsideTeam(sessionId, mainKind, set) : null;
  const staged = listStaged(team, advanced, lastPromptId).filter(({ id, state }) => id !== sessionId && (swarm.answered || state !== null));
  const { shown: pets, hidden } = arrangePets(staged, limit);
  const endedUnseen = new Set(hidden.filter(isOver).map(({ id }) => id));
  const presence = without(advanced, endedUnseen);
  if (root.id && presence !== before) setStages(new Map(stages).set(root.id, presence));

  const rootId = root.id;
  const dismiss = React.useCallback((id: string) => setStages((held) => {
    const present = rootId ? held.get(rootId) : undefined;
    if (!rootId || !present?.has(id)) return held;
    return new Map(held).set(rootId, without(present, new Set([id])));
  }), [rootId, setStages]);

  const finished = React.useMemo(() => listFinished(team, presence).filter(({ id }) => id !== sessionId), [presence, sessionId, team]);
  return { root, ownLook, pets, overflow: hidden.length - endedUnseen.size, finished, swarmUnreadable: swarm.failed, mail: swarm.mail, dismiss };
};
