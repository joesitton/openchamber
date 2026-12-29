import React from 'react';
import { z } from 'zod';

import { addressMail, LEAD_NAME, type Mail } from '@/components/chat/buddies/swarmMail';
import { captureRuntimeInstance } from '@/lib/runtime-switch';
import { runtimeFetch } from '@/lib/runtime-fetch';
import { everyDelay } from '@/lib/timing/everyDelay';
import { ClockPausedContext } from './clockPausedContext';

const POLL_MS = 2_000;
const TIMEOUT_MS = 15_000;

const answerSchema = z.object({
  team: z.object({
    run: z.string(),
    members: z.array(z.object({
      name: z.string(),
      agent: z.string(),
      session: z.string(),
      task: z.string().nullable(),
      retired: z.boolean(),
      done: z.boolean().default(false),
      blocked: z.boolean().default(false),
      waitsFor: z.array(z.string()),
    })),
    posts: z.array(z.object({ n: z.number(), from: z.string(), to: z.array(z.string()) })).default([]),
  }).nullable(),
});

type Team = z.infer<typeof answerSchema>['team'];
type SwarmMember = NonNullable<Team>['members'][number];
type SwarmTeam = { members: ReadonlyMap<string, SwarmMember>; failed: boolean; answered: boolean };

const UNANSWERED: SwarmTeam = { members: new Map(), failed: false, answered: false };
const NO_TEAM: SwarmTeam = { ...UNANSWERED, answered: true };
const NO_RUNS: ReadonlyMap<string, SwarmTeam> = new Map();
const NO_MAIL: readonly Mail[] = [];

const mailSince = (team: Team, lastPost: number): readonly Mail[] => (
  team ? addressMail(team.posts.filter(({ n }) => n > lastPost), new Map([[LEAD_NAME, team.run], ...team.members.map(({ name, session }) => [name, session] as const)])) : []
);

const isJson = (response: Response): boolean => /^application\/json\b/i.test(response.headers.get('content-type') ?? '');

const readTeam = async (runId: string, directory: string): Promise<Team | 'unsupported'> => {
  const response = await runtimeFetch(`/api/swarm-team/${encodeURIComponent(runId)}`, {
    directory, headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!isJson(response) && (response.ok || response.status === 404)) return 'unsupported';
  if (!response.ok) throw new Error(`Swarm team request failed with ${response.status}`);
  return answerSchema.parse(await response.json()).team;
};

export const useSwarmTeam = (runId: string | null, directory: string | null): SwarmTeam & { mail: readonly Mail[] } => {
  const paused = React.useContext(ClockPausedContext);
  const [runs, setRuns] = React.useState(NO_RUNS);
  const [mail, setMail] = React.useState(NO_MAIL);

  React.useEffect(() => {
    if (!runId || !directory || paused) return;
    const isCurrentRuntime = captureRuntimeInstance();
    let stopped = false;
    let reading = false;
    let lastAnswer = '';
    let lastPost: number | null = null;
    let stopPolling = () => {};
    const stop = () => {
      stopped = true;
      stopPolling();
    };
    const hold = (next: (held: SwarmTeam) => SwarmTeam) => setRuns((held) => new Map(held).set(runId, next(held.get(runId) ?? UNANSWERED)));
    const read = async () => {
      if (reading) return;
      reading = true;
      try {
        const team = await readTeam(runId, directory);
        const answer = JSON.stringify(team);
        if (stopped || !isCurrentRuntime() || answer === lastAnswer) return;
        lastAnswer = answer;
        if (team === 'unsupported') {
          stop();
          hold(() => NO_TEAM);
        } else {
          hold(() => ({ members: new Map(team?.members.map((member) => [member.session, member])), failed: false, answered: true }));
          const fresh = lastPost === null ? NO_MAIL : mailSince(team, lastPost);
          if (fresh.length > 0) setMail(fresh);
          lastPost = Math.max(lastPost ?? 0, ...(team?.posts.map(({ n }) => n) ?? []));
        }
      } catch (error) {
        if (stopped || !isCurrentRuntime() || lastAnswer === 'failed') return;
        console.warn('[swarm-team] failed to read:', error);
        lastAnswer = 'failed';
        hold((held) => ({ members: held.members, failed: true, answered: true }));
      } finally {
        reading = false;
      }
    };
    stopPolling = everyDelay(POLL_MS, () => void read());
    void read();
    return stop;
  }, [directory, paused, runId]);

  if (!runId || !directory) return { ...NO_TEAM, mail };
  return { ...(runs.get(runId) ?? UNANSWERED), mail };
};
