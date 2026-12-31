import { describe, expect, test } from 'bun:test';
import {
  advancePresence, arrangePets, assignLooks, PET_KINDS, PET_SET_CHOICES, PET_SETS, planActivity, resolvePetState, resolveOwnState,
  type PetFacts, type PetKind, type PetSet, type PetState, type Presence,
} from './petState';

const facts = (fields: Partial<PetFacts>): PetFacts => ({
  asksUser: false, running: false, tool: null, helpersRunning: false, shellRunning: false, waitingOnBackground: false, failed: false, done: false, member: null, ...fields,
});

describe('what a pet shows', () => {
  const shownForTool = [
    ['shell', 'term'], ['edit', 'edit'], ['write', 'edit'], ['patch', 'edit'], ['read', 'read'], ['grep', 'find'], ['glob', 'find'],
    ['subagent', 'kids'], ['webfetch', 'think'], ['some_extension_tool', 'think'], [null, 'think'],
  ] as const;
  for (const [tool, state] of shownForTool) {
    test(`a running ${tool} call shows as ${state}`, () => {
      expect(resolvePetState(facts({ running: true, tool }))).toBe(state);
    });
  }

  test('a request for the user comes before everything else', () => {
    expect(resolvePetState(facts({ asksUser: true, running: true, tool: 'edit', failed: true }))).toBe('needs');
  });

  test('an agent whose own turn ended shows what it still waits on', () => {
    expect(resolvePetState(facts({ done: true, helpersRunning: true }))).toBe('kids');
    expect(resolvePetState(facts({ done: true, shellRunning: true }))).toBe('term');
    expect(resolvePetState(facts({ done: true, waitingOnBackground: true }))).toBe('think');
  });

  const member = { over: false, queued: false, blocked: false };

  test('a swarm member queues, rests between turns and is done once its part is over', () => {
    expect(resolvePetState(facts({ done: true, member: { ...member, queued: true } }))).toBe('queued');
    expect(resolvePetState(facts({ done: true, member }))).toBe('idle');
    expect(resolvePetState(facts({ done: true, member: { ...member, over: true } }))).toBe('done');
    expect(resolvePetState(facts({ running: true, member: { ...member, queued: true } }))).toBe('think');
  });

  test('a blocked member shows it only while it is not working, and never over a request for the user', () => {
    const blocked = { ...member, blocked: true };
    expect(resolvePetState(facts({ done: true, member: blocked }))).toBe('blocked');
    expect(resolvePetState(facts({ running: true, member: blocked }))).toBe('think');
    expect(resolvePetState(facts({ asksUser: true, member: blocked }))).toBe('needs');
  });

  test('an agent whose status is not known yet shows nothing', () => {
    expect(resolvePetState(facts({}))).toBeNull();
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

  test('after a long command the laptop stays out for the edit that may follow', () => {
    const running = { activity: 'term', since: 1_000, callId: 'a' } as const;
    expect(planActivity(running, { id: 'a', activity: 'term', running: false }, 9_000)).toEqual({ activity: 'think', wait: 2_500 });
    expect(planActivity(running, { id: 'b', activity: 'edit', running: true }, 10_000)).toEqual({ activity: 'edit', wait: 0 });
    expect(planActivity(running, { id: 'b', activity: 'think', running: true }, 10_000)).toEqual({ activity: 'think', wait: 2_500 });
    expect(planActivity(running, { id: 'b', activity: 'read', running: true }, 10_000)).toEqual({ activity: 'read', wait: 0 });
  });

  test('after a long read the book stays out for the search that may follow', () => {
    const longRead = { activity: 'read', since: 1_000, callId: 'a' } as const;
    expect(planActivity(longRead, { id: 'a', activity: 'read', running: false }, 9_000)).toEqual({ activity: 'think', wait: 2_500 });
    expect(planActivity(longRead, { id: 'b', activity: 'find', running: true }, 10_000)).toEqual({ activity: 'find', wait: 0 });
  });

  test('a command moved to the background takes the laptop with it at once', () => {
    const handedOver = { id: 'a', activity: 'term', running: false, handedOver: true } as const;
    expect(planActivity({ activity: 'term', since: 1_000, callId: 'a' }, handedOver, 1_200)).toEqual({ activity: 'think', wait: 0 });
    expect(planActivity(thinking, handedOver, 1_200)).toEqual({ activity: 'think', wait: 0 });
    expect(planActivity({ ...thinking, callId: 'a' }, handedOver, 1_200)).toBeNull();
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
  const step = (previous: Presence, states: Record<string, PetState | null>, lastPromptId = 'p1') => advancePresence(previous, new Map(Object.entries(states)), lastPromptId);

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

  test('a status that is lost for a moment does not remove a pet', () => {
    const stage = step(new Map(), { a: 'edit' });
    expect(step(stage, { a: null })).toBe(stage);
  });

  test('a removed session leaves and an unchanged team keeps its identity', () => {
    const stage = step(new Map(), { a: 'edit', b: 'think' });
    expect(step(stage, { a: 'read', b: 'think' })).toBe(stage);
    expect([...step(stage, { a: 'read' }).keys()]).toEqual(['a']);
  });
});

describe("the chat's own agent", () => {
  const facts = { asksUser: false, retrying: false, running: false, helpersRunning: false, failed: false };

  test('raises its hand before anything else', () => {
    expect(resolveOwnState({ asksUser: true, retrying: true, running: true, helpersRunning: true, failed: true })).toBe('needs');
  });

  test('shows its helpers only while it does nothing itself', () => {
    expect(resolveOwnState({ ...facts, helpersRunning: true, failed: true })).toBe('kids');
    expect(resolveOwnState({ ...facts, helpersRunning: true, running: true })).toBe('think');
  });

  test('dozes until the next try, also while the turn counts as running', () => {
    expect(resolveOwnState({ ...facts, retrying: true, running: true })).toBe('idle');
  });

  test('gets up from an earlier failure as soon as it works again', () => {
    expect(resolveOwnState({ ...facts, failed: true })).toBe('failed');
    expect(resolveOwnState({ ...facts, failed: true, running: true })).toBe('think');
  });

  test('rests when there is nothing to do', () => {
    expect(resolveOwnState(facts)).toBe('rest');
  });
});

describe('looks and order', () => {
  const agents = Array.from({ length: 25 }, (_, index) => ({ id: `s${String(index).padStart(2, '0')}`, created: index }));

  const namesOf = (count: number, mainKind: PetKind, set: PetSet) => {
    const team = Array.from({ length: count }, (_, index) => ({ id: `s${String(index).padStart(3, '0')}`, created: index }));
    const looks = assignLooks(team, mainKind, set);
    return team.map(({ id }) => `${looks.get(id)?.kind}-${looks.get(id)?.coat}`);
  };

  test('every kind belongs to one set', () => {
    const { animals, plants, elementals } = PET_SETS;
    expect([animals.length, plants.length, elementals.length]).toEqual([9, 7, 4]);
    expect([...PET_KINDS].sort()).toEqual([...animals, ...plants, ...elementals].sort());
    expect(new Set(PET_KINDS).size).toBe(20);
  });

  for (const { set, mainKind, kinds } of [
    { set: 'animals', mainKind: 'wisp', kinds: 9 }, { set: 'animals', mainKind: 'cat', kinds: 8 },
    { set: 'plants', mainKind: 'wisp', kinds: 7 }, { set: 'elementals', mainKind: 'wisp', kinds: 3 },
    { set: 'mixed', mainKind: 'wisp', kinds: 19 },
  ] as const) {
    test(`a ${set} team beside a ${mainKind} uses its ${kinds} kinds, then their next coats`, () => {
      const names = namesOf(kinds * 3 + 1, mainKind, set);
      const kindOf = (name: string) => name.split('-')[0];
      const used = new Set(names.map(kindOf));
      expect([...used].sort()).toEqual((set === 'mixed' ? PET_KINDS : PET_SETS[set]).filter((kind) => kind !== mainKind).sort());
      expect(new Set(names.slice(0, kinds).map(kindOf)).size).toBe(kinds);
      expect(new Set(names).size).toBe(kinds * 3);
      expect(names.slice(0, kinds * 3)).toContain(names[kinds * 3]);
    });
  }

  test('different agents get different looks, not the same first one in every chat', () => {
    const looks = Array.from({ length: 60 }, (_, index) => {
      const id = `ses_d3cf30434ffehlQk71fG1x${index}`;
      return assignLooks([{ id, created: 0 }], 'cat', 'mixed').get(id);
    });
    expect(new Set(looks.map((look) => look?.kind)).size).toBeGreaterThan(12);
    expect(new Set(looks.map((look) => look?.coat)).size).toBe(3);
  });

  test('another main pet changes only the lone agents that wore it', () => {
    for (const { id } of agents) {
      const lookBeside = (mainKind: PetKind) => assignLooks([{ id, created: 0 }], mainKind, 'animals').get(id);
      const before = lookBeside('wisp');
      if (before?.kind !== 'cat') expect(lookBeside('cat')).toEqual(before);
    }
  });

  test('never gives a subagent the kind picked for the main agent', () => {
    for (const picked of PET_KINDS) {
      for (const set of PET_SET_CHOICES) {
        const kinds = [...assignLooks(agents, picked, set).values()].map(({ kind }) => kind);
        expect(kinds).not.toContain(picked);
      }
    }
  });

  test('keeps a look when others join, in any list order', () => {
    const before = assignLooks(agents.slice(0, 3), 'wisp', 'mixed');
    const after = assignLooks([...agents].reverse(), 'wisp', 'mixed');
    for (const { id } of agents.slice(0, 3)) expect(after.get(id)).toEqual(before.get(id));
  });

  test('puts whoever needs the user at the near end and folds the rest into a count', () => {
    const team = agents.slice(0, 5).map((agent, index) => ({ ...agent, state: index === 4 ? 'needs' as const : 'think' as const }));
    const { shown, hidden } = arrangePets(team, 3);
    expect(shown.map(({ id }) => id)).toEqual(['s01', 's00', 's04']);
    expect(hidden.map(({ id }) => id)).toEqual(['s02', 's03']);
  });
});
