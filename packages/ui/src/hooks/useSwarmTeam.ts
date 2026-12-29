import React from 'react';
import { z } from 'zod';

import { captureRuntimeInstance } from '@/lib/runtime-switch';
import { runtimeFetch } from '@/lib/runtime-fetch';
import { everyDelay } from '@/lib/timing/everyDelay';
import { ClockPausedContext } from './clockPausedContext';

const POLL_MS = 2_000;

const answerSchema = z.object({
  team: z.object({
    run: z.string(),
    members: z.array(z.object({
      name: z.string(),
      session: z.string(),
      task: z.string().nullable(),
      retired: z.boolean(),
      waitsFor: z.array(z.string()),
    })),
  }).nullable(),
});

type Team = z.infer<typeof answerSchema>['team'];
type SwarmMember = NonNullable<Team>['members'][number];
type SwarmTeam = { runId: string | null; members: ReadonlyMap<string, SwarmMember>; failed: boolean };

const NO_TEAM: SwarmTeam = { runId: null, members: new Map(), failed: false };

const readTeam = async (runId: string, directory: string): Promise<Team> => {
  const response = await runtimeFetch(`/api/swarm-team/${encodeURIComponent(runId)}`, { directory, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Swarm team request failed with ${response.status}`);
  return answerSchema.parse(await response.json()).team;
};

export const useSwarmTeam = (runId: string | null, directory: string | null): SwarmTeam => {
  const paused = React.useContext(ClockPausedContext);
  const [held, setHeld] = React.useState<SwarmTeam>(NO_TEAM);

  React.useEffect(() => {
    if (!runId || !directory || paused) return;
    const isCurrentRuntime = captureRuntimeInstance();
    let stopped = false;
    let reading = false;
    let lastAnswer = '';
    const read = async () => {
      if (reading) return;
      reading = true;
      try {
        const team = await readTeam(runId, directory);
        const answer = JSON.stringify(team);
        if (stopped || !isCurrentRuntime() || answer === lastAnswer) return;
        lastAnswer = answer;
        setHeld({ runId, members: new Map(team?.members.map((member) => [member.session, member])), failed: false });
      } catch (error) {
        if (stopped || !isCurrentRuntime()) return;
        if (lastAnswer !== 'failed') console.warn('[swarm-team] failed to read:', error);
        lastAnswer = 'failed';
        setHeld((current) => ({ runId, members: current.runId === runId ? current.members : NO_TEAM.members, failed: true }));
      } finally {
        reading = false;
      }
    };
    void read();
    const stopPolling = everyDelay(POLL_MS, () => void read());
    return () => {
      stopped = true;
      stopPolling();
    };
  }, [directory, paused, runId]);

  return held.runId === runId ? held : NO_TEAM;
};
