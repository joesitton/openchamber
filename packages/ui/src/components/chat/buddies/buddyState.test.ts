import { describe, expect, test } from 'bun:test';
import { advancePresence, arrangeBuddies, assignLooks, planActivity, resolveBuddyState, type BuddyFacts, type BuddyState, type Presence } from './buddyState';

const facts = (fields: Partial<BuddyFacts>): BuddyFacts => ({
  asksUser: false, running: false, tool: null, helpersRunning: false, shellRunning: false, waitingOnBackground: false, failed: false, done: false, member: null, ...fields,
});

describe('what a buddy shows', () => {
  const shownForTool = [
    ['shell', 'term'], ['edit', 'edit'], ['write', 'edit'], ['patch', 'edit'], ['read', 'read'], ['grep', 'find'], ['glob', 'find'],
    ['subagent', 'kids'], ['webfetch', 'think'], ['some_extension_tool', 'think'], [null, 'think'],
  ] as const;
  for (const [tool, state] of shownForTool) {
    test(`a running ${tool} call shows as ${state}`, () => {
      expect(resolveBuddyState(facts({ running: true, tool }))).toBe(state);
    });
  }

  test('a request for the user comes before everything else', () => {
    expect(resolveBuddyState(facts({ asksUser: true, running: true, tool: 'edit', failed: true }))).toBe('needs');
  });

  test('an agent whose own turn ended shows what it still waits on', () => {
    expect(resolveBuddyState(facts({ done: true, helpersRunning: true }))).toBe('kids');
    expect(resolveBuddyState(facts({ done: true, shellRunning: true }))).toBe('term');
    expect(resolveBuddyState(facts({ done: true, waitingOnBackground: true }))).toBe('think');
  });

  test('a swarm member queues, rests between turns and is done once retired', () => {
    expect(resolveBuddyState(facts({ done: true, member: { retired: false, queued: true } }))).toBe('queued');
    expect(resolveBuddyState(facts({ done: true, member: { retired: false, queued: false } }))).toBe('idle');
    expect(resolveBuddyState(facts({ done: true, member: { retired: true, queued: false } }))).toBe('done');
    expect(resolveBuddyState(facts({ running: true, member: { retired: false, queued: true } }))).toBe('think');
  });

  test('an agent whose status is not known yet shows nothing', () => {
    expect(resolveBuddyState(facts({}))).toBeNull();
  });
});

describe('when a prop comes and goes', () => {
  const thinking = { activity: 'think', since: 0, callId: null } as const;
  const reading = { activity: 'read', since: 1_000, callId: 'a' } as const;

  test('a call that was over in an instant still shows its prop at once', () => {
    expect(planActivity(thinking, { id: 'a', activity: 'read', running: false }, 1_000)).toEqual({ activity: 'read', wait: 0 });
  });

  test('a prop stays three seconds, then goes away once its call has ended', () => {
    expect(planActivity(reading, { id: 'a', activity: 'read', running: false }, 1_500)).toEqual({ activity: 'think', wait: 2_500 });
    expect(planActivity(reading, { id: 'a', activity: 'read', running: true }, 9_000)).toBeNull();
  });

  test('quick calls in a row change the prop only after its time', () => {
    expect(planActivity(reading, { id: 'b', activity: 'term', running: true }, 2_000)).toEqual({ activity: 'term', wait: 2_000 });
  });

  test('another call of the same kind keeps the prop out longer', () => {
    expect(planActivity(reading, { id: 'b', activity: 'read', running: false }, 2_000)).toEqual({ activity: 'read', wait: 0 });
  });

  test('a call already shown never plays twice', () => {
    expect(planActivity({ activity: 'think', since: 0, callId: 'a' }, { id: 'a', activity: 'read', running: false }, 9_000)).toBeNull();
  });
});

describe('who is on stage', () => {
  const step = (previous: Presence, states: Record<string, BuddyState | null>, lastPromptId = 'p1') => advancePresence(previous, new Map(Object.entries(states)), lastPromptId);

  test('agents that ended before they were seen never appear', () => {
    expect(step(new Map(), { a: 'done', b: 'failed', c: null }).size).toBe(0);
  });

  test('an agent seen working stays through its ending and can come back', () => {
    let stage = step(new Map(), { a: 'edit', b: 'term' });
    stage = step(stage, { a: 'done', b: 'failed' });
    expect([...stage.keys()]).toEqual(['a', 'b']);
    stage = step(new Map(), { a: 'done', b: 'failed' });
    expect(stage.size).toBe(0);
    expect([...step(stage, { a: 'think', b: 'failed' }).keys()]).toEqual(['a']);
  });

  test('a resting swarm member stays only if it was seen active', () => {
    expect(step(new Map(), { a: 'idle', b: 'idle' }).size).toBe(0);
    const stage = step(new Map(), { a: 'think', b: 'idle', c: 'queued' });
    expect([...step(stage, { a: 'idle', b: 'idle', c: 'idle' }).keys()]).toEqual(['a', 'c']);
  });

  test('a failure remembers the prompt it happened under until the agent works again', () => {
    const failed = step(step(new Map(), { a: 'edit' }), { a: 'failed' }, 'p1');
    expect(step(failed, { a: 'failed' }, 'p2').get('a')?.failedAtPrompt).toBe('p1');
    expect(step(failed, { a: 'think' }, 'p2').get('a')?.failedAtPrompt).toBeNull();
  });

  test('a status that is lost for a moment does not remove a buddy', () => {
    const stage = step(new Map(), { a: 'edit' });
    expect(step(stage, { a: null })).toBe(stage);
  });

  test('a removed session leaves and an unchanged team keeps its identity', () => {
    const stage = step(new Map(), { a: 'edit', b: 'think' });
    expect(step(stage, { a: 'read', b: 'think' })).toBe(stage);
    expect([...step(stage, { a: 'read' }).keys()]).toEqual(['a']);
  });
});

describe('looks and order', () => {
  const agents = Array.from({ length: 25 }, (_, index) => ({ id: `s${String(index).padStart(2, '0')}`, created: index }));

  test('gives eight animals, then their next coats, for 24 different buddies', () => {
    const looks = assignLooks(agents);
    const names = agents.map(({ id }) => `${looks.get(id)?.kind}-${looks.get(id)?.coat}`);
    expect(new Set(names.slice(0, 24)).size).toBe(24);
    expect(new Set(names.slice(0, 8).map((name) => name.split('-')[0])).size).toBe(8);
    expect(names[8]).toBe('ghost-1');
    expect(names[24]).toBe(names[0]);
  });

  test('keeps a look when others join, in any list order', () => {
    const before = assignLooks(agents.slice(0, 3));
    const after = assignLooks([...agents].reverse());
    for (const { id } of agents.slice(0, 3)) expect(after.get(id)).toEqual(before.get(id));
  });

  test('puts whoever needs the user at the near end and folds the rest into a count', () => {
    const team = agents.slice(0, 5).map((agent, index) => ({ ...agent, state: index === 4 ? 'needs' as const : 'think' as const }));
    const { shown, hidden } = arrangeBuddies(team, 3);
    expect(shown.map(({ id }) => id)).toEqual(['s01', 's00', 's04']);
    expect(hidden.map(({ id }) => id)).toEqual(['s02', 's03']);
  });
});
