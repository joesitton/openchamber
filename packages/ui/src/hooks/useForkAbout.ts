import React from 'react';
import { z } from 'zod';
import { fetchOpenCodeUpgradeStatus } from '@/components/update/openCodeUpgrade';
import { fetchReleaseNotes, type ReleaseNotesRelease } from '@/components/update/releaseNotes';
import { runtimeFetch } from '@/lib/runtime-fetch';

const syncResponse = z.object({
  problem: z.object({ kind: z.enum(['failed', 'stale']), at: z.string(), url: z.string() }).nullable(),
});

type SyncProblem = NonNullable<z.infer<typeof syncResponse>['problem']>;

const loadSyncProblem = async (signal: AbortSignal): Promise<SyncProblem | null> => {
  const response = await runtimeFetch('/api/openchamber/fork-sync', { headers: { Accept: 'application/json' }, signal });
  if (!response.ok) return null;
  const parsed = syncResponse.safeParse(await response.json());
  return parsed.success ? parsed.data.problem : null;
};

const useLoaded = <T,>(load: (signal: AbortSignal) => Promise<T | null>): T | null => {
  const [value, setValue] = React.useState<T | null>(null);
  React.useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (loaded) => { if (!controller.signal.aborted) setValue(loaded); },
      () => undefined,
    );
    return () => controller.abort();
  }, [load]);
  return value;
};

export const useForkSyncProblem = () => useLoaded(loadSyncProblem);

const loadOpenCodeVersion = async () => (await fetchOpenCodeUpgradeStatus()).currentVersion;

export const useOpenCodeVersion = () => useLoaded(loadOpenCodeVersion);

export const useReleaseNotes = (version: string): ReleaseNotesRelease | null => {
  const load = React.useCallback(async (signal: AbortSignal) => (await fetchReleaseNotes(version, null, signal))?.[0] ?? null, [version]);
  return useLoaded(load);
};
