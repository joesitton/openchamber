import { isFileChangeTool, isShellTool, isSubagentTool, normalizeToolName, OPENCODE_TOOLS } from '@/lib/opencode/tools';

export type BuddyActivity = 'read' | 'find' | 'edit' | 'term' | 'think' | 'kids';
export type BuddyState = BuddyActivity | 'needs' | 'blocked' | 'queued' | 'idle' | 'done' | 'failed';

export type BuddyFacts = {
  asksUser: boolean;
  running: boolean;
  tool: string | null;
  helpersRunning: boolean;
  shellRunning: boolean;
  waitingOnBackground: boolean;
  failed: boolean;
  done: boolean;
  member: { over: boolean; queued: boolean; blocked: boolean } | null;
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
  if (facts.member?.blocked) return 'blocked';
  if (facts.member && !facts.member.over) return 'idle';
  return facts.done || facts.member ? 'done' : null;
};

type OwnFacts = Pick<BuddyFacts, 'asksUser' | 'running' | 'helpersRunning' | 'failed'> & { retrying: boolean };

export const resolveOwnState = ({ asksUser, retrying, running, helpersRunning, failed }: OwnFacts): 'needs' | 'idle' | 'think' | 'kids' | 'failed' | 'rest' => {
  if (asksUser) return 'needs';
  if (retrying) return 'idle';
  if (running) return 'think';
  if (helpersRunning) return 'kids';
  return failed ? 'failed' : 'rest';
};

export const CHEER_MS = 3_000;
const PROP_STAYS_MS = 3_000;
const LAPTOP_LINGERS_MS = 2_500;

export type ShownActivity = { activity: BuddyActivity; since: number; callId: string | null };
export type LatestCall = { id: string; activity: BuddyActivity; running: boolean; handedOver?: boolean };

export const planActivity = (shown: ShownActivity, call: LatestCall | null, now: number) => {
  const unseen = call !== null && call.id !== shown.callId;
  const activity = call && !call.handedOver && (call.running || unseen) ? call.activity : 'think';
  if (activity === shown.activity && !unseen) return null;
  if (call?.handedOver) return { activity, wait: 0 };
  const stays = shown.activity === 'think' || activity === shown.activity ? 0 : PROP_STAYS_MS;
  const isLaptopIdle = activity === 'think' && (shown.activity === 'edit' || shown.activity === 'term');
  return { activity, wait: Math.max(isLaptopIdle ? LAPTOP_LINGERS_MS : 0, shown.since + stays - now) };
};

type BuddyPresence = { failedAtPrompt: string | null };
export type Presence = ReadonlyMap<string, BuddyPresence>;

const PRESENT: BuddyPresence = { failedAtPrompt: null };

export const advancePresence = (previous: Presence, states: ReadonlyMap<string, BuddyState | null>, lastPromptId: string | null): Presence => {
  const next = new Map<string, BuddyPresence>();
  for (const [id, state] of states) {
    const before = previous.get(id);
    const isResting = state === null || state === 'done' || state === 'failed' || state === 'idle';
    if (isResting && !before) continue;
    if (state === null && before) next.set(id, before);
    else if (state === 'failed') next.set(id, before?.failedAtPrompt ? before : { failedAtPrompt: lastPromptId });
    else next.set(id, PRESENT);
  }
  const unchanged = next.size === previous.size
    && [...next].every(([id, presence]) => previous.get(id)?.failedAtPrompt === presence.failedAtPrompt);
  return unchanged ? previous : next;
};

export const BUDDY_KINDS = ['ghost', 'cat', 'sprout', 'bunny', 'mushroom', 'chick', 'frog', 'wisp'] as const;
export type BuddyKind = (typeof BUDDY_KINDS)[number];
export const BUDDY_COATS = ['first', 'second', 'third'] as const;
export type BuddyCoat = (typeof BUDDY_COATS)[number];
type BuddyLook = { kind: BuddyKind; coat: number };
export type DressedLook = BuddyLook & { hasHat: boolean };

export const assignLooks = (agents: readonly { id: string; created: number }[], mainKind: BuddyKind): ReadonlyMap<string, BuddyLook> => {
  const kinds = BUDDY_KINDS.filter((kind) => kind !== mainKind);
  const ordered = [...agents].sort((left, right) => left.created - right.created || left.id.localeCompare(right.id));
  return new Map(ordered.map(({ id }, index) => [id, {
    kind: kinds[index % kinds.length],
    coat: Math.floor(index / kinds.length) % BUDDY_COATS.length,
  }]));
};

export const arrangeBuddies = <T extends { id: string; created: number; state: BuddyState | null }>(buddies: readonly T[], limit: number) => {
  const nearestFirst = [...buddies].sort((left, right) => (
    Number(right.state === 'needs') - Number(left.state === 'needs')
    || left.created - right.created
    || left.id.localeCompare(right.id)
  ));
  return { shown: nearestFirst.slice(0, limit).reverse(), hidden: nearestFirst.slice(limit) };
};
