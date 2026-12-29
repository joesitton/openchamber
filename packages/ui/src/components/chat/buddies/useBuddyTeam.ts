import React from 'react';

import { useSubagentRows, type SubagentRow } from '@/components/chat/work-status/useSubagentRows';
import { useRootSession } from '@/hooks/useRootSession';
import { useSwarmTeam } from '@/hooks/useSwarmTeam';
import { useBackgroundShellsStore } from '@/sync/background-shells';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { collectSessionAndAncestorIds, hasActiveSubagent, useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { advancePresence, assignLooks, resolveBuddyState, type BuddyLook, type BuddyPresence, type BuddyState } from './buddyState';

export type TeamBuddy = {
  id: string;
  created: number;
  row: SubagentRow;
  look: BuddyLook;
  state: BuddyState | null;
  running: boolean;
  waitsFor: readonly string[];
};

type Presence = ReadonlyMap<string, BuddyPresence>;
const NOBODY: Presence = new Map();
const NO_STAGES: ReadonlyMap<string, Presence> = new Map();

const idsIn = (joined: string): ReadonlySet<string> => new Set(joined ? joined.split('\n') : []);

const useAskingIds = (ids: readonly string[]): ReadonlySet<string> => {
  const joined = useGlobalBlockingRequestsStore(React.useCallback((state) => {
    if (state.bySession.size === 0) return '';
    const asking = new Set([...state.bySession.keys()].flatMap((sessionId) => collectSessionAndAncestorIds(sessionId)));
    return ids.filter((id) => asking.has(id)).join('\n');
  }, [ids]));
  return React.useMemo(() => idsIn(joined), [joined]);
};

export const useBuddyTeam = (sessionId: string | null, directory: string | null) => {
  const root = useRootSession(sessionId, directory);
  const rows = useSubagentRows(root.id, root.directory);
  const swarm = useSwarmTeam(rows.length > 0 ? root.id : null, root.directory);
  const [stages, setStages] = React.useState(NO_STAGES);

  const joinedIds = rows.map((row) => row.child.id).join('\n');
  const ids = React.useMemo(() => [...idsIn(joinedIds)], [joinedIds]);
  const asking = useAskingIds(ids);
  const withHelpers = useGlobalSessionStatusStore(React.useCallback(
    (state) => ids.filter((id) => hasActiveSubagent(id, state.activeSessionIds)).join('\n'), [ids],
  ));
  const withShell = useBackgroundShellsStore(React.useCallback(
    (state) => ids.filter((id) => state.sessionIds.has(id)).join('\n'), [ids],
  ));

  const team = React.useMemo(() => {
    const helped = idsIn(withHelpers);
    const inShell = idsIn(withShell);
    const looks = assignLooks(rows.map(({ child }) => ({ id: child.id, created: child.time.created })));
    return rows.flatMap((row): TeamBuddy[] => {
      const { id } = row.child;
      const look = looks.get(id);
      if (!look) return [];
      const member = swarm.members.get(id);
      const running = row.busy && !row.waitingOnBackground;
      const state = resolveBuddyState({
        asksUser: row.blocked || row.asked || asking.has(id),
        running,
        tool: null,
        helpersRunning: helped.has(id),
        shellRunning: inShell.has(id),
        waitingOnBackground: row.waitingOnBackground,
        failed: row.failed,
        done: row.done,
        member: member ? { retired: member.retired, queued: member.waitsFor.length > 0 } : null,
      });
      return [{ id, created: row.child.time.created, row, look, state, running, waitsFor: member?.waitsFor ?? [] }];
    });
  }, [asking, rows, swarm.members, withHelpers, withShell]);

  const before = (root.id ? stages.get(root.id) : undefined) ?? NOBODY;
  const presence = team.length > 0 ? advancePresence(before, new Map(team.map(({ id, state }) => [id, state]))) : before;
  if (root.id && presence !== before) setStages(new Map(stages).set(root.id, presence));

  const rootId = root.id;
  const dismiss = React.useCallback((id: string) => setStages((held) => {
    const present = rootId ? held.get(rootId) : undefined;
    if (!rootId || !present?.has(id)) return held;
    return new Map(held).set(rootId, new Map([...present].filter(([heldId]) => heldId !== id)));
  }), [rootId]);

  return { root, buddies: team.filter(({ id }) => presence.has(id)), swarmUnreadable: swarm.failed, dismiss };
};
