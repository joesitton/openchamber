import React from 'react';

import { useSessionTreeShells } from '@/hooks/useSessionTreeShells';
import { useBackgroundShellsStore, type EndedShell, type TrackedShell } from '@/sync/background-shells';
import { TUCKED } from './model/laptopMoves';

export type Laptop = { shell: TrackedShell; end: EndedShell | null; arrives: boolean };
export const RESULT_KEYS = {
  good: 'chat.workStatus.subagent.done',
  bad: 'chat.workStatus.subagent.failed',
  stopped: 'chat.workflow.agent.stopped',
} as const;
type LaptopResult = keyof typeof RESULT_KEYS;

type Shells = ReadonlyMap<string, TrackedShell>;
type Held = { sessionId: string | null; shells: Shells; alreadyThere: ReadonlySet<string> };

export const resultOf = ({ status, exit }: EndedShell): LaptopResult => {
  if (status === 'stopped' || status === 'unknown') return 'stopped';
  return status === 'exited' && (exit ?? 0) === 0 ? 'good' : 'bad';
};

const byId = (shells: readonly TrackedShell[]): Shells => new Map(shells.map((shell) => [shell.id, shell]));

const advance = (held: Shells, running: readonly TrackedShell[], ended: ReadonlyMap<string, EndedShell>, limit: number): Shells => {
  const live = byId(running);
  const kept = [...held.values()].flatMap((shell) => live.get(shell.id) ?? (ended.has(shell.id) ? shell : []));
  const added = running.filter(({ id }) => !held.has(id));
  const next = byId([...kept, ...added].filter(({ id }, index) => index < limit || live.has(id)));
  const isUnchanged = next.size === held.size && [...next].every(([id, shell]) => held.get(id) === shell);
  return isUnchanged ? held : next;
};

const withIds = (ids: ReadonlySet<string>, added: readonly string[]): ReadonlySet<string> => (
  added.every((id) => ids.has(id)) ? ids : new Set([...ids, ...added])
);

export const useLaptops = (sessionId: string | null, limit: number) => {
  const running = useSessionTreeShells(sessionId ?? '');
  const ended = useBackgroundShellsStore((state) => state.ended);
  const startHere = (): Held => ({ sessionId, shells: byId(running), alreadyThere: new Set(running.map(({ id }) => id)) });
  const [held, setHeld] = React.useState<Held>(startHere);
  const here = held.sessionId === sessionId ? held : startHere();
  const shells = advance(here.shells, running, ended, limit);
  const alreadyThere = withIds(here.alreadyThere, [...shells.keys()].slice(limit + TUCKED));
  if (here !== held || shells !== here.shells || alreadyThere !== here.alreadyThere) setHeld({ ...here, shells, alreadyThere });

  const remove = React.useCallback((id: string) => setHeld((current) => ({
    ...current, shells: new Map([...current.shells].filter(([shellId]) => shellId !== id)),
  })), []);
  const land = React.useCallback((id: string) => setHeld((current) => ({
    ...current, alreadyThere: withIds(current.alreadyThere, [id]),
  })), []);

  const liveIds = new Set(running.map(({ id }) => id));
  const laptops = [...shells.values()].map((shell): Laptop => ({
    shell, end: liveIds.has(shell.id) ? null : ended.get(shell.id) ?? null, arrives: shell.seenMoving === true && !alreadyThere.has(shell.id),
  }));
  return { shown: laptops.slice(0, limit), hidden: laptops.slice(limit), remove, land };
};
