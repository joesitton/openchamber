import React from 'react';
import { flushSync } from 'react-dom';

import { canKick, type ModelKind } from '@/components/chat/pets/model/clips';
import { prefersStillness } from '@/components/chat/pets/motion';
import type { ThrowAct } from '@/components/chat/pets/player/clipPlan';
import type { ThrowMoment } from '@/components/chat/pets/player/stage';
import type { Laptop } from '@/components/chat/pets/useLaptops';
import { afterDelay } from '@/lib/timing/afterDelay';
import { useLatestRef } from './useLatestRef';

export type Release = { act: ThrowAct; order: number };
type Releases = ReadonlyMap<string, Release>;

const NOT_THROWN_YET_MS = 2_500;
const pickAct = (kind: ModelKind): ThrowAct => (canKick(kind) && Math.random() < 0.5 ? 'kick' : 'toss');
const release = (released: Releases, laptops: readonly Laptop[], act: ThrowAct): Releases => new Map([
  ...released, ...laptops.map(({ shell }, order): [string, Release] => [shell.id, { act, order }]),
]);

export const useLaptopThrow = (laptops: readonly Laptop[], sessionId: string | null, kind: ModelKind) => {
  const [thrown, setThrown] = React.useState<{ sessionId: string | null; act: ThrowAct } | null>(null);
  const act = thrown?.sessionId === sessionId ? thrown.act : null;
  if (thrown && act === null) setThrown(null);
  const [released, setReleased] = React.useState<Releases>(new Map());
  const waiting = laptops.filter(({ arrives, shell }) => arrives && !released.has(shell.id));
  const own = waiting.filter(({ shell }) => shell.sessionID === sessionId);
  const others = waiting.filter(({ shell }) => shell.sessionID !== sessionId);
  if (own.length > 0 && act === null) setThrown({ sessionId, act: pickAct(kind) });
  if (others.length > 0) setReleased(release(released, others, 'toss'));

  const letGo = (current: ThrowAct) => setReleased((before) => release(before, own, current));
  const onThrow = (moment: ThrowMoment) => {
    if (act === null) return;
    if (moment === 'letsGo') {
      flushSync(() => letGo(act));
      return;
    }
    letGo(act);
    setThrown(null);
  };
  const latestOnThrow = useLatestRef(onThrow);
  React.useEffect(() => {
    if (act === null) return;
    return afterDelay(prefersStillness() ? 0 : NOT_THROWN_YET_MS, () => latestOnThrow.current('over'));
  }, [act, latestOnThrow, sessionId]);

  return { act, released, onThrow };
};
