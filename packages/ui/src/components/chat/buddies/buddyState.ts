import { isFileChangeTool, isShellTool, isSubagentTool, normalizeToolName, OPENCODE_TOOLS } from '@/lib/opencode/tools';

export type BuddyActivity = 'read' | 'find' | 'edit' | 'term' | 'think' | 'kids';
export type BuddyState = BuddyActivity | 'needs' | 'queued' | 'idle' | 'done' | 'failed';

export type BuddyFacts = {
  asksUser: boolean;
  running: boolean;
  tool: string | null;
  helpersRunning: boolean;
  shellRunning: boolean;
  waitingOnBackground: boolean;
  failed: boolean;
  done: boolean;
  member: { retired: boolean; queued: boolean } | null;
};

export const activityOfTool = (tool: string | null): BuddyActivity => {
  if (!tool) return 'think';
  if (isShellTool(tool)) return 'term';
  if (isFileChangeTool(tool)) return 'edit';
  if (isSubagentTool(tool)) return 'kids';
  const name = normalizeToolName(tool);
  if (name === OPENCODE_TOOLS.read) return 'read';
  return name === OPENCODE_TOOLS.grep || name === OPENCODE_TOOLS.glob ? 'find' : 'think';
};

export const resolveBuddyState = (facts: BuddyFacts): BuddyState | null => {
  if (facts.asksUser) return 'needs';
  if (facts.running) return activityOfTool(facts.tool);
  if (facts.helpersRunning) return 'kids';
  if (facts.shellRunning) return 'term';
  if (facts.waitingOnBackground) return 'think';
  if (facts.failed) return 'failed';
  if (facts.member?.queued) return 'queued';
  if (facts.member && !facts.member.retired) return 'idle';
  return facts.done || facts.member ? 'done' : null;
};

const PROP_STAYS_MS = 3_000;

export type ShownActivity = { activity: BuddyActivity; since: number; callId: string | null };
export type LatestCall = { id: string; activity: BuddyActivity; running: boolean };

export const planActivity = (shown: ShownActivity, call: LatestCall | null, now: number) => {
  const unseen = call !== null && call.id !== shown.callId;
  const activity = call && (call.running || unseen) ? call.activity : 'think';
  if (activity === shown.activity && !unseen) return null;
  const stays = shown.activity === 'think' || activity === shown.activity ? 0 : PROP_STAYS_MS;
  return { activity, wait: Math.max(0, shown.since + stays - now) };
};

export type BuddyPresence = 'live' | 'done' | 'failed';

export const advancePresence = (
  previous: ReadonlyMap<string, BuddyPresence>,
  states: ReadonlyMap<string, BuddyState | null>,
): ReadonlyMap<string, BuddyPresence> => {
  const next = new Map<string, BuddyPresence>();
  for (const [id, state] of states) {
    const before = previous.get(id);
    if (state === 'done' || state === 'failed') {
      if (before) next.set(id, state);
    } else if (state) {
      next.set(id, 'live');
    } else if (before) {
      next.set(id, before);
    }
  }
  const unchanged = next.size === previous.size && [...next].every(([id, presence]) => previous.get(id) === presence);
  return unchanged ? previous : next;
};

export const BUDDY_KINDS = ['ghost', 'cat', 'sprout', 'bunny', 'mushroom', 'chick', 'frog', 'wisp'] as const;
export type BuddyKind = (typeof BUDDY_KINDS)[number];
const COAT_COUNT = 3;
export type BuddyLook = { kind: BuddyKind; coat: number };

export const assignLooks = (agents: readonly { id: string; created: number }[]): ReadonlyMap<string, BuddyLook> => {
  const ordered = [...agents].sort((left, right) => left.created - right.created || left.id.localeCompare(right.id));
  return new Map(ordered.map(({ id }, index) => [id, {
    kind: BUDDY_KINDS[index % BUDDY_KINDS.length],
    coat: Math.floor(index / BUDDY_KINDS.length) % COAT_COUNT,
  }]));
};

export const arrangeBuddies = <T extends { id: string; created: number; state: BuddyState | null }>(buddies: readonly T[], limit: number) => {
  const nearestFirst = [...buddies].sort((left, right) => (
    Number(right.state === 'needs') - Number(left.state === 'needs')
    || left.created - right.created
    || left.id.localeCompare(right.id)
  ));
  return { shown: nearestFirst.slice(0, limit).reverse(), overflow: Math.max(0, buddies.length - limit) };
};
