import { hash32 } from '@/lib/hash32';
import { isFileChangeTool, isShellTool, isSubagentTool, normalizeToolName, OPENCODE_TOOLS } from '@/lib/opencode/tools';

export type PetActivity = 'read' | 'find' | 'edit' | 'term' | 'think' | 'kids';
export type PetState = PetActivity | 'needs' | 'blocked' | 'queued' | 'idle' | 'done' | 'failed';

export type PetFacts = {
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

export const activityOfTool = (tool: string | null): PetActivity => {
  if (!tool) return 'think';
  if (isShellTool(tool)) return 'term';
  if (isFileChangeTool(tool)) return 'edit';
  if (isSubagentTool(tool)) return 'kids';
  const name = normalizeToolName(tool);
  if (name === OPENCODE_TOOLS.read) return 'read';
  return name === OPENCODE_TOOLS.grep || name === OPENCODE_TOOLS.glob ? 'find' : 'think';
};

export const resolvePetState = (facts: PetFacts): PetState | null => {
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

type OwnFacts = Pick<PetFacts, 'asksUser' | 'running' | 'helpersRunning' | 'failed'> & { retrying: boolean };

export const resolveOwnState = ({ asksUser, retrying, running, helpersRunning, failed }: OwnFacts): 'needs' | 'idle' | 'think' | 'kids' | 'failed' | 'rest' => {
  if (asksUser) return 'needs';
  if (retrying) return 'idle';
  if (running) return 'think';
  if (helpersRunning) return 'kids';
  return failed ? 'failed' : 'rest';
};

export const CHEER_MS = 3_000;
const PROP_STAYS_MS = 3_000;
const PROP_LINGERS_MS = 2_500;

export type ShownActivity = { activity: PetActivity; since: number; callId: string | null };
export type LatestCall = { id: string; activity: PetActivity; running: boolean; handedOver?: boolean };

export const planActivity = (shown: ShownActivity, call: LatestCall | null, now: number) => {
  const unseen = call !== null && call.id !== shown.callId;
  const activity = call && !call.handedOver && (call.running || unseen) ? call.activity : 'think';
  if (activity === shown.activity && !unseen) return null;
  if (call?.handedOver) return { activity, wait: 0 };
  const stays = shown.activity === 'think' || activity === shown.activity ? 0 : PROP_STAYS_MS;
  const isPropIdle = activity === 'think' && shown.activity !== 'think' && shown.activity !== 'kids';
  return { activity, wait: Math.max(isPropIdle ? PROP_LINGERS_MS : 0, shown.since + stays - now) };
};

type PetPresence = { failedAtPrompt: string | null };
export type Presence = ReadonlyMap<string, PetPresence>;

const PRESENT: PetPresence = { failedAtPrompt: null };

export const advancePresence = (previous: Presence, states: ReadonlyMap<string, PetState | null>, lastPromptId: string | null): Presence => {
  const next = new Map<string, PetPresence>();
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

export const PET_SETS = {
  animals: ['cat', 'bunny', 'chick', 'frog', 'penguin', 'axolotl', 'hammerhead', 'alligator', 'dog'],
  plants: ['sprout', 'mushroom', 'cactus', 'monstera', 'snakePlant', 'succulent', 'bonsai'],
  elementals: ['wisp', 'ghost', 'droplet', 'cloud', 'pebble', 'iceCube', 'spark'],
} as const;
export const PET_SET_CHOICES = ['animals', 'plants', 'elementals', 'mixed'] as const;
export type PetSet = (typeof PET_SET_CHOICES)[number];
export type PetKind = (typeof PET_SETS)[keyof typeof PET_SETS][number];
export const PET_KINDS: readonly PetKind[] = Object.values(PET_SETS).flat();
export const PET_COATS = ['first', 'second', 'third'] as const;
export type PetCoat = (typeof PET_COATS)[number];
type PetLook = { kind: PetKind; coat: number };
export type DressedLook = PetLook & { hasHat: boolean };

export const assignLooks = (agents: readonly { id: string; created: number }[], mainKind: PetKind, set: PetSet): ReadonlyMap<string, PetLook> => {
  const available: readonly PetKind[] = set === 'mixed' ? PET_KINDS : PET_SETS[set];
  const kinds = available.filter((kind) => kind !== mainKind);
  const ordered = [...agents].sort((left, right) => left.created - right.created || left.id.localeCompare(right.id));
  const lastCoat = new Map<PetKind, number>();
  let free = kinds;
  return new Map(ordered.map(({ id }) => {
    const liking = (kind: PetKind) => hash32(`${kind}:${id}`);
    const kind = free.reduce((best, next) => (liking(next) > liking(best) ? next : best));
    free = free.length > 1 ? free.filter((other) => other !== kind) : kinds;
    const worn = lastCoat.get(kind);
    const coat = (worn === undefined ? hash32(id) : worn + 1) % PET_COATS.length;
    lastCoat.set(kind, coat);
    return [id, { kind, coat }];
  }));
};

export const arrangePets = <T extends { id: string; created: number; state: PetState | null }>(pets: readonly T[], limit: number) => {
  const nearestFirst = [...pets].sort((left, right) => (
    Number(right.state === 'needs') - Number(left.state === 'needs')
    || left.created - right.created
    || left.id.localeCompare(right.id)
  ));
  return { shown: nearestFirst.slice(0, limit).reverse(), hidden: nearestFirst.slice(limit) };
};
