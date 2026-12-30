import { afterDelay } from '@/lib/timing/afterDelay';
import type { PetKind, PetState, DressedLook } from '../petState';
import type { Gesture } from '../swarmMail';
import { BODIES, COATS } from './bodies';
import { createFailedMotion, drawFailed, FAILED_STYLES, type FailedMotion } from './failedPose';
import { drawFront, FRONT_STYLES } from './frontPose';
import { HAT_STYLES } from './hat';
import { joinLoopClock } from './loopClock';
import { createHoverSpring, prefersStillness, type Carried, type HoverSpring } from './motion';
import { buildWorkStyles, drawWork, isOnLaptop, keepsProp, putWorkAway, stanceOf, switchPaper, switchWindow, type WorkActivity } from './workPose';

export type StagedState = PetState | Gesture['act'] | 'leave' | 'rest' | 'ready';

type FrontState = Exclude<StagedState, WorkActivity | 'failed' | 'ready'>;

type Pose =
  | { type: 'front'; element: HTMLElement; state: FrontState; spring: HoverSpring }
  | { type: 'work'; element: HTMLElement; state: WorkActivity; spring: HoverSpring }
  | { type: 'failed'; element: HTMLElement; state: 'failed'; motion: FailedMotion };

export type PetStage = {
  show: (state: StagedState, arriving?: boolean) => void;
  helpers: (count: number) => void;
  hover: (on: boolean) => void;
  watch: (on: boolean) => void;
  push: (movedBy: number) => void;
  still: (on: boolean) => void;
  destroy: () => void;
};

const HELPERS_LEAVE_BEFORE_CHEER_MS = 620;
const HELPERS_GONE_MS = 1050;
const SIGN_AWAY_MS = 350;

const STYLES = {
  front: () => FRONT_STYLES,
  work: () => buildWorkStyles('work'),
  workFromLow: () => buildWorkStyles('workFromLow'),
  failed: () => FAILED_STYLES,
};
const sheets = new Map<keyof typeof STYLES, CSSStyleSheet>();
const sheetFor = (type: Pose['type'], kind: PetKind): CSSStyleSheet => {
  const name = type === 'work' ? stanceOf(kind) : type;
  const known = sheets.get(name);
  if (known) return known;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLES[name]() + HAT_STYLES);
  sheets.set(name, sheet);
  return sheet;
};

const COAT_COLORS = 5;
const EASE_OUT = 'cubic-bezier(.23,1,.32,1)';
const BLEND_MS = 320;
const TURN_MS = 420;
const FLOATING_HEIGHT = 7;
const VIEW_UNITS_PER_PIXEL = 40 / 36;
const MOVING_PARTS = ['.jump', '.lean', '.top', '.tail', '.eyes'] as const;

const transformOf = (element: Element): DOMMatrix => new DOMMatrix(getComputedStyle(element).transform);

const readParts = (root: ShadowRoot): Map<string, DOMMatrix> => new Map(MOVING_PARTS.flatMap((name) => {
  const part = [...root.querySelectorAll(name)].find((candidate) => !candidate.closest('.under'));
  return part ? [[name, transformOf(part)] as const] : [];
}));

const blendParts = (root: ShadowRoot, before: ReadonlyMap<string, DOMMatrix>, isSameDrawing: boolean): void => {
  for (const [name, held] of before) {
    if (name === '.eyes' && !isSameDrawing) continue;
    for (const part of root.querySelectorAll(name)) {
      const gap = transformOf(part).inverse().multiply(held);
      const size = Math.abs(gap.a - 1) + Math.abs(gap.b) + Math.abs(gap.c) + Math.abs(gap.d - 1) + Math.abs(gap.e) + Math.abs(gap.f);
      if (Number.isFinite(size) && size > 0.002) part.animate([{ transform: gap.toString() }, { transform: 'none' }], { duration: BLEND_MS, easing: EASE_OUT, composite: 'add' });
    }
  }
};

const startFromRest = (element: HTMLElement): void => {
  element.dataset.state = 'rest';
  element.getBoundingClientRect();
};

const babiesFor = (helpers: number): number => Math.min(Math.max(helpers, 1), 2);
const showBabies = (element: HTMLElement, count: number): void => {
  ['.k1', '.k2'].forEach((name, index) => {
    const baby = element.querySelector(name);
    const isHere = index < count;
    if (!baby || baby.classList.contains('here') === isHere) return;
    baby.classList.toggle('here', isHere);
    baby.classList.toggle('gone', !isHere);
  });
};

const isWork = (state: StagedState): state is WorkActivity => (
  state === 'read' || state === 'find' || state === 'edit' || state === 'term'
);

export const createPetStage = (host: HTMLElement, look: DressedLook, rhythm: number): PetStage => {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const coat = COATS[look.kind][look.coat];
  for (let index = 0; index < COAT_COLORS; index += 1) host.style.setProperty(`--r${index + 1}`, coat[index] ?? '');
  host.style.setProperty('--d', `${(-(rhythm * 0.73 % 4)).toFixed(2)}s`);
  host.style.setProperty('--w', `${(4.6 + rhythm * 0.37 % 1.1).toFixed(2)}s`);

  let pose: Pose | null = null;
  let wanted: StagedState | null = null;
  let arrived = false;
  let hovered = false;
  let watching = false;
  let helpers = 0;
  let cancelWait: (() => void) | null = null;
  let leaveClock: (() => void) | null = null;
  const setStill = (on: boolean) => {
    host.toggleAttribute('data-still', on);
    if (on || prefersStillness()) {
      leaveClock?.();
      leaveClock = null;
    } else {
      leaveClock ??= joinLoopClock(host, root);
    }
  };
  setStill(false);

  const applyPointer = () => {
    if (!pose) return;
    if (pose.type === 'failed') {
      pose.motion.grab(hovered);
      return;
    }
    pose.spring.lift(hovered);
    pose.spring.watch(watching);
  };

  const stopPose = () => {
    if (pose?.type === 'failed') pose.motion.stop();
    else pose?.spring.stop();
  };

  const mount = (type: Pose['type'], markup: string): HTMLElement => {
    stopPose();
    root.adoptedStyleSheets = [sheetFor(type, look.kind)];
    root.innerHTML = markup;
    const element = root.querySelector<HTMLElement>('.v');
    if (!element) throw new Error('A pet drawing needs a .v element');
    return element;
  };

  const carried = (): Carried | undefined => {
    if (!pose) return undefined;
    if (pose.type !== 'failed') return pose.spring.carry();
    return { height: hovered && !prefersStillness() ? FLOATING_HEIGHT : 0, speed: 0, tilt: 0, swing: 0, hovered, watching: false, elapsed: 0 };
  };

  const showFront = (state: FrontState) => {
    if (pose?.type !== 'front') {
      const motion = carried();
      const element = mount('front', `<div class="v${BODIES[look.kind].floats ? ' fl' : ''}">${drawFront(look.kind, look.hasHat)}</div>`);
      pose = { type: 'front', element, state, spring: createHoverSpring(element, motion) };
      if (motion) startFromRest(element);
    }
    pose.element.classList.toggle('woke', pose.state === 'queued' && state !== 'queued');
    pose.state = state;
    pose.element.dataset.state = state;
    showBabies(pose.element, state === 'kids' ? babiesFor(helpers) : 0);
  };

  const showWork = (activity: WorkActivity) => {
    if (pose?.type === 'work' && !pose.element.classList.contains('in') && keepsProp(pose.state, activity)) {
      if (isOnLaptop(activity)) switchWindow(pose.element, activity, prefersStillness());
      else switchPaper(pose.element, activity, prefersStillness());
      pose.state = activity;
      return;
    }
    const motion = carried();
    const element = mount('work', drawWork(look.kind, activity, look.hasHat));
    if (motion && !prefersStillness()) {
      for (const part of element.querySelectorAll('.face,.side')) part.animate([{ transform: 'none' }, {}], { duration: TURN_MS, easing: EASE_OUT });
    }
    if (prefersStillness()) element.classList.add('held');
    element.addEventListener('animationend', (event) => {
      if (event.animationName.startsWith('swing') && !element.classList.contains('in')) element.classList.add('held');
    });
    pose = { type: 'work', element, state: activity, spring: createHoverSpring(element, motion) };
  };

  const showFailed = (instantly: boolean) => {
    const lift = Math.max(0, carried()?.height ?? 0) * VIEW_UNITS_PER_PIXEL;
    const element = mount('failed', drawFailed(look.kind, look.hasHat));
    element.style.setProperty('--lift', `${lift.toFixed(2)}px`);
    element.classList.toggle('falls', !instantly);
    const doll = element.querySelector<SVGElement>('.doll');
    if (!doll) throw new Error('A failed pet needs a .doll element');
    pose = { type: 'failed', element, state: 'failed', motion: createFailedMotion(doll, look.kind) };
    pose.motion.fail(instantly, lift);
  };

  const enter = (state: StagedState) => {
    const first = pose === null;
    const drawn = pose?.element;
    const before = first || prefersStillness() ? null : readParts(root);
    host.toggleAttribute('data-leaving', state === 'leave' && pose?.type === 'front');
    host.toggleAttribute('data-fading', state === 'leave' && pose?.type === 'failed');
    if (state === 'failed') showFailed(first || arrived);
    else if (isWork(state)) showWork(state);
    else if (state === 'ready') {
      if (pose?.type !== 'front' || (pose.state !== 'idle' && pose.state !== 'done')) showFront('rest');
    }
    else if (state !== 'leave' || pose?.type !== 'failed') showFront(state);
    applyPointer();
    if (before && pose?.type !== 'failed') blendParts(root, before, pose?.element === drawn);
  };

  const finishCurrent = (next: StagedState): number => {
    if (!pose || prefersStillness()) return 0;
    if (pose.type === 'work') return keepsProp(pose.state, next) ? 0 : putWorkAway(pose.element, pose.state, look.kind);
    if (pose.type === 'front' && pose.state === 'blocked' && (isWork(next) || next === 'failed')) {
      pose.element.dataset.state = 'rest';
      return SIGN_AWAY_MS;
    }
    if (pose.type !== 'front' || pose.state !== 'kids') return 0;
    showBabies(pose.element, 0);
    return isWork(next) || next === 'failed' ? HELPERS_GONE_MS : HELPERS_LEAVE_BEFORE_CHEER_MS;
  };

  return {
    show: (state, arriving = false) => {
      if (state === wanted) return;
      wanted = state;
      arrived = arriving;
      if (cancelWait) return;
      const wait = finishCurrent(state);
      if (wait === 0) {
        enter(state);
        return;
      }
      cancelWait = afterDelay(wait, () => {
        cancelWait = null;
        if (wanted) enter(wanted);
      });
    },
    helpers: (count) => {
      helpers = count;
      if (pose?.type === 'front' && pose.state === 'kids' && !cancelWait) showBabies(pose.element, babiesFor(count));
    },
    hover: (on) => {
      hovered = on;
      applyPointer();
    },
    watch: (on) => {
      watching = on;
      applyPointer();
    },
    push: (movedBy) => {
      if (pose?.type === 'failed') pose.motion.push(movedBy);
    },
    still: setStill,
    destroy: () => {
      leaveClock?.();
      cancelWait?.();
      stopPose();
    },
  };
};
