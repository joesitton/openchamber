import { afterDelay } from '@/lib/timing/afterDelay';
import { clamp, createMotionLoop, prefersStillness } from './motion';
import { nearestUpright, nearGround, perchNear, releaseSpeed, stepFlight, takeOff, type Flight, type Room, type Span, type TrailPoint } from './throwing';

export type Throwable = { summon: (on: boolean) => void; destroy: () => void };
export type KeptSpot = { current: number };

type Options = { kept: KeptSpot; onAloft: (aloft: boolean) => void; onLift: () => void };
type Hop = { x: number; y: number; angle: number; to: number; done: number; seconds: number };
type Grab = { startX: number; startY: number; offsetX: number; offsetY: number; lifted: boolean };

const DRAG_STARTS_PX = 5;
const EDGE_PX = 12;
const HOP_HEIGHT_PX = 24;
const RECHECK_MS = 400;
const TRAIL_LENGTH = 40;
const STEPS_PER_FRAME = 4;
const SOLID = '[data-status-pill],[data-pet-id],.oc-pet-nook,button,[role="img"]';

export const makeThrowable = (slot: HTMLElement, { kept, onAloft, onLift }: Options): Throwable => {
  const grip = slot.querySelector<HTMLElement>('button');
  const drawing = slot.querySelector<HTMLElement>('[data-pet-id]');
  const column = slot.closest<HTMLElement>('.chat-input-column');
  if (!grip || !drawing || !column) throw new Error('A throwable pet needs a button, a drawing and a column');

  let x = 0;
  let y = 0;
  let angle = 0;
  let spin = 0;
  let squash = 0;
  let squashSpeed = 0;
  let flight: Flight | null = null;
  let hop: Hop | null = null;
  let grab: Grab | null = null;
  let trail: TrailPoint[] = [];
  let wasDragged = false;
  let aloft = false;
  let summoned = false;
  let cancelRecheck: (() => void) | null = null;

  const isHeld = () => grab?.lifted === true;
  const isResting = () => !flight && !hop && !isHeld();
  const reach = () => slot.offsetWidth * 1.1;

  const measureRoom = (): Room => {
    const home = slot.getBoundingClientRect();
    const across = column.getBoundingClientRect();
    const chatTop = slot.closest('[data-composer-bound]')?.getBoundingClientRect().top ?? home.top;
    return {
      left: Math.min(0, across.left + EDGE_PX - home.left),
      right: Math.max(0, across.right - EDGE_PX - home.right),
      ceiling: Math.min(0, chatTop - home.top),
    };
  };
  const spotFor = (wanted: number): number => {
    if (summoned) return 0;
    const home = slot.getBoundingClientRect();
    const others = slot.closest('[data-composer-riders]')?.querySelectorAll(SOLID) ?? [];
    const taken = [...others].flatMap((other): Span[] => {
      const { left, right, top, bottom, width } = other.getBoundingClientRect();
      const isInTheWay = !slot.contains(other) && width > 1 && bottom > home.top && top < home.bottom;
      return isInTheWay ? [[left - home.left - home.width, right - home.left]] : [];
    });
    return perchNear(wanted, measureRoom(), taken, reach());
  };

  const setAloft = (on: boolean) => {
    if (on === aloft) return;
    aloft = on;
    onAloft(on);
  };
  const draw = () => {
    const isHome = x === 0 && y === 0 && angle === 0;
    grip.style.transform = isHome ? '' : `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${angle.toFixed(2)}deg)`;
    slot.style.setProperty('--away-x', `${x.toFixed(2)}px`);
    slot.style.setProperty('--off-y', `${y.toFixed(2)}px`);
    slot.style.setProperty('--near-ground', String(nearGround(y, angle)));
    drawing.style.transform = squash === 0 ? '' : `scale(${(1 + squash * 0.5).toFixed(4)},${(1 - squash).toFixed(4)})`;
    slot.toggleAttribute('data-away', isHeld() || (isResting() && x !== 0));
    slot.toggleAttribute('data-near-home', isHeld() && Math.abs(x) < reach());
    slot.toggleAttribute('data-held', isHeld());
  };
  const rest = (at: number) => {
    x = at;
    y = 0;
    angle = 0;
    spin = 0;
    flight = null;
    hop = null;
    kept.current = at;
    setAloft(false);
  };

  const advanceHeld = (seconds: number) => {
    const { vx } = releaseSpeed(trail, performance.now());
    spin += ((clamp(vx * 0.03, -38, 38) - angle) * 130 - spin * 15) * seconds;
    angle += spin * seconds;
  };
  const advanceHop = (current: Hop, seconds: number) => {
    current.done = Math.min(1, current.done + seconds / current.seconds);
    const { done } = current;
    x = current.x + (current.to - current.x) * done;
    y = current.y * (1 - done) - 4 * HOP_HEIGHT_PX * done * (1 - done);
    angle = current.angle * (1 - done);
    if (done < 1) return;
    squashSpeed = 3.2;
    rest(current.to);
  };
  const advanceFlight = (current: Flight, room: Room, seconds: number) => {
    const next = stepFlight(current, room, seconds);
    flight = next;
    ({ x, y, angle } = next);
    if (next.thud > 0) squashSpeed = next.thud;
    if (next.landed) setAloft(false);
    if (next.settled) settle();
  };
  const loop = createMotionLoop((elapsed) => {
    const seconds = elapsed / STEPS_PER_FRAME;
    const room = flight ? measureRoom() : null;
    for (let step = 0; step < STEPS_PER_FRAME; step += 1) {
      squashSpeed += (-squash * 420 - squashSpeed * 22) * seconds;
      squash = clamp(squash + squashSpeed * seconds, -0.16, 0.3);
      if (isHeld()) advanceHeld(seconds);
      else if (hop) advanceHop(hop, seconds);
      else if (flight && room) advanceFlight(flight, room, seconds);
    }
    if (isResting() && Math.abs(squash) < 0.002 && Math.abs(squashSpeed) < 0.02) {
      squash = 0;
      squashSpeed = 0;
    }
    draw();
  }, () => isResting() && squash === 0 && squashSpeed === 0);

  const hopTo = (to: number) => {
    flight = null;
    setAloft(false);
    if (prefersStillness()) {
      rest(to);
      draw();
      return;
    }
    hop = { x, y, angle: angle - nearestUpright(angle), to, done: 0, seconds: 0.3 + Math.abs(to - x) / 1400 };
    loop.run();
  };
  const settle = () => {
    const to = spotFor(x);
    if (Math.abs(to - x) > 1) hopTo(to);
    else rest(to);
  };
  const recheck = () => {
    cancelRecheck ??= afterDelay(RECHECK_MS, () => {
      cancelRecheck = null;
      if (!isResting() || x === 0) return;
      const to = spotFor(x);
      if (Math.abs(to - x) > 1) hopTo(to);
    });
  };

  const lift = () => {
    if (!grab) return;
    grab.lifted = true;
    flight = null;
    hop = null;
    angle -= nearestUpright(angle);
    onLift();
    setAloft(true);
    if (!prefersStillness()) loop.run();
  };
  const follow = (event: PointerEvent) => {
    if (!grab) return;
    trail = [...trail, { at: event.timeStamp, x: event.clientX, y: event.clientY }].slice(-TRAIL_LENGTH);
    if (!grab.lifted) {
      if (Math.hypot(event.clientX - grab.startX, event.clientY - grab.startY) < DRAG_STARTS_PX) return;
      lift();
    }
    const room = measureRoom();
    x = clamp(event.clientX + grab.offsetX, room.left, room.right);
    y = clamp(event.clientY + grab.offsetY, room.ceiling, 0);
    draw();
  };
  const letGo = (event: PointerEvent) => {
    window.removeEventListener('pointermove', follow);
    window.removeEventListener('pointerup', letGo);
    window.removeEventListener('pointercancel', letGo);
    if (!grab) return;
    wasDragged = grab.lifted;
    grab = null;
    if (!wasDragged) return;
    if (prefersStillness()) {
      hopTo(spotFor(x));
      return;
    }
    flight = takeOff(x, y, angle, releaseSpeed(trail, event.timeStamp));
    loop.run();
  };
  const take = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    wasDragged = false;
    grip.setPointerCapture(event.pointerId);
    grab = { startX: event.clientX, startY: event.clientY, offsetX: x - event.clientX, offsetY: y - event.clientY, lifted: false };
    trail = [{ at: event.timeStamp, x: event.clientX, y: event.clientY }];
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo);
    if (flight || hop) lift();
  };
  const swallowClickAfterDrag = (event: MouseEvent) => {
    if (!wasDragged || event.detail === 0) return;
    wasDragged = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  grip.addEventListener('pointerdown', take);
  grip.addEventListener('click', swallowClickAfterDrag, true);
  const resized = new ResizeObserver(recheck);
  resized.observe(column);
  const rearranged = new MutationObserver(recheck);
  const riders = slot.closest('[data-composer-riders]');
  if (riders) rearranged.observe(riders, { childList: true, characterData: true, subtree: true });
  if (kept.current !== 0) {
    x = kept.current;
    draw();
    recheck();
  }

  return {
    summon: (on) => {
      summoned = on;
      if (on && !isHeld() && x !== 0) hopTo(0);
    },
    destroy: () => {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', letGo);
      window.removeEventListener('pointercancel', letGo);
      grip.removeEventListener('pointerdown', take);
      grip.removeEventListener('click', swallowClickAfterDrag, true);
      resized.disconnect();
      rearranged.disconnect();
      cancelRecheck?.();
      loop.stop();
    },
  };
};
