import React from 'react';

import { holdPlane, type Flight, type Spot } from '@/components/chat/buddies/drawing/flight';
import { prefersStillness } from '@/components/chat/buddies/drawing/motion';
import { deliverable, enqueueMail, type Addressee, type Mail, type MailPhase } from '@/components/chat/buddies/swarmMail';
import { afterDelay } from '@/lib/timing/afterDelay';
import { useLatestRef } from './useLatestRef';

const RAISE_ARM_MS = 350;
const PUT_AWAY_MS = 1_150;
const HOLD_MS = 350;
const FLIGHT_MS = 1_150;
const LAND_MS = 900;
const EMPTY_HANDED = ['think', 'idle', 'blocked', 'rest'];
const NO_MAIL: readonly Mail[] = [];

const findBuddy = (layer: HTMLElement, id: string): HTMLElement | null => (
  layer.closest('[data-composer-slot]')?.querySelector<HTMLElement>(`[data-buddy-id="${CSS.escape(id)}"]`) ?? null
);

const raisedHand = (buddy: HTMLElement, layer: HTMLElement): Spot & { size: number } => {
  const origin = layer.getBoundingClientRect();
  const { left, top, width, height } = buddy.getBoundingClientRect();
  return { x: left - origin.left + width * 0.95, y: top - origin.top + height * 0.33, size: width };
};

const isEmptyHanded = (buddy: HTMLElement | null): boolean => {
  const { buddyState, ownBuddyState } = buddy?.closest<HTMLElement>('[data-buddy-state],[data-own-buddy-state]')?.dataset ?? {};
  return EMPTY_HANDED.includes(buddyState ?? ownBuddyState ?? '');
};

const takeOut = (layer: HTMLElement, { from, to }: Mail): Flight[] => {
  const sender = findBuddy(layer, from);
  if (!sender) return [];
  const hand = raisedHand(sender, layer);
  return to.flatMap((id) => {
    const receiver = findBuddy(layer, id);
    return receiver ? [holdPlane(layer, hand, raisedHand(receiver, layer), hand.size * 1.4)] : [];
  });
};

export const useBuddyMail = (rootId: string | null, arrived: readonly Mail[], shown: readonly Addressee[]) => {
  const layerRef = React.useRef<HTMLDivElement>(null);
  const latestShown = useLatestRef(shown);
  const [queue, setQueue] = React.useState(NO_MAIL);
  const [phase, setPhase] = React.useState<MailPhase>('aim');
  const [seen, setSeen] = React.useState(arrived);
  const [queueRoot, setQueueRoot] = React.useState(rootId);

  if (rootId !== queueRoot) {
    setQueueRoot(rootId);
    setQueue(NO_MAIL);
    setPhase('aim');
    setSeen(arrived);
  } else if (arrived !== seen) {
    setSeen(arrived);
    if (!prefersStillness()) setQueue(enqueueMail(queue, arrived.flatMap((mail) => deliverable(mail, shown) ?? [])));
  }

  const current = queue.length > 0 ? queue[0] : null;

  React.useEffect(() => {
    const layer = layerRef.current;
    if (!current || !layer) return;
    const putAwayMs = isEmptyHanded(findBuddy(layer, current.from)) ? 0 : PUT_AWAY_MS;
    let flights: Flight[] = [];
    let cancel = () => {};
    const finish = () => {
      setQueue((held) => held.slice(1));
      setPhase('aim');
    };
    const land = () => {
      setPhase('land');
      cancel = afterDelay(LAND_MS, finish);
    };
    const launch = () => {
      setPhase('fly');
      for (const flight of flights) flight.fly(FLIGHT_MS);
      cancel = afterDelay(FLIGHT_MS, land);
    };
    cancel = afterDelay(RAISE_ARM_MS + putAwayMs, () => {
      const allowed = deliverable(current, latestShown.current);
      flights = allowed ? takeOut(layer, allowed) : [];
      if (flights.length === 0) finish();
      else cancel = afterDelay(HOLD_MS, launch);
    });
    return () => {
      cancel();
      for (const { element } of flights) element.remove();
    };
  }, [current, latestShown]);

  return { layerRef, mail: current, phase };
};
