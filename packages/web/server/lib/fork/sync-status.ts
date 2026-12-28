import { z } from 'zod';
import { fetchWithOutboundProxy } from '../outbound-proxy.js';
import type { JsonValue } from '../shared/json-values.js';
import { FORK } from './identity.js';

const FAILED_CONCLUSIONS: ReadonlySet<string | null> = new Set(['failure', 'timed_out', 'startup_failure']);
const STALE_AFTER_MS = 3 * 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

const runsResponse = z.object({
  workflow_runs: z.array(z.object({
    conclusion: z.string().nullable(),
    html_url: z.string().startsWith('https://github.com/'),
    updated_at: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  })),
});

export interface SyncProblem {
  kind: 'failed' | 'stale';
  at: string;
  url: string;
}

export const readSyncProblem = (payload: JsonValue, now: number): SyncProblem | null => {
  const parsed = runsResponse.safeParse(payload);
  const run = parsed.success ? parsed.data.workflow_runs[0] : undefined;
  if (!run) return null;
  const problem = { at: run.updated_at, url: run.html_url };
  if (FAILED_CONCLUSIONS.has(run.conclusion)) return { kind: 'failed', ...problem };
  return now - Date.parse(run.updated_at) > STALE_AFTER_MS ? { kind: 'stale', ...problem } : null;
};

export const fetchSyncProblem = async (): Promise<SyncProblem | null> => {
  try {
    const query = new URLSearchParams({ event: 'schedule', branch: 'main', status: 'completed', per_page: '1' });
    const response = await fetchWithOutboundProxy(`https://api.github.com/repos/${FORK.repository}/actions/workflows/${FORK.syncWorkflow}/runs?${query}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'openchamber-fork' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return response.ok ? readSyncProblem(await response.json(), Date.now()) : null;
  } catch {
    return null;
  }
};
