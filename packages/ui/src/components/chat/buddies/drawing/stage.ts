import { afterDelay } from '@/lib/timing/afterDelay';
import type { BuddyState, DressedLook } from '../buddyState';
import type { Gesture } from '../swarmMail';
import { BODIES, COATS } from './bodies';
import { createFailedMotion, drawFailed, FAILED_STYLES, type FailedMotion } from './failedPose';
import { drawFront, FRONT_STYLES } from './frontPose';
import { HAT_STYLES } from './hat';
import { joinLoopClock } from './loopClock';
import { createHoverSpring, prefersStillness, type HoverSpring } from './motion';
import { buildWorkStyles, drawWork, putWorkAway, type WorkActivity } from './workPose';

export type StagedState = BuddyState | Gesture['act'] | 'leave' | 'rest';

type FrontState = Exclude<StagedState, WorkActivity | 'failed'>;

type Pose =
  | { type: 'front'; element: HTMLElement; state: FrontState; spring: HoverSpring }
  | { type: 'work'; element: HTMLElement; state: WorkActivity; spring: HoverSpring }
  | { type: 'failed'; element: HTMLElement; state: 'failed'; motion: FailedMotion };

export type BuddyStage = {
  show: (state: StagedState) => void;
  hover: (on: boolean) => void;
  watch: (on: boolean) => void;
  push: (movedBy: number) => void;
  still: (on: boolean) => void;
  destroy: () => void;
};

const HELPERS_LEAVE_BEFORE_CHEER_MS = 620;
const HELPERS_GONE_MS = 1050;

const sheets = new Map<Pose['type'], CSSStyleSheet>();
const sheetFor = (type: Pose['type']): CSSStyleSheet => {
  const known = sheets.get(type);
  if (known) return known;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync((type === 'front' ? FRONT_STYLES : type === 'work' ? buildWorkStyles() : FAILED_STYLES) + HAT_STYLES);
  sheets.set(type, sheet);
  return sheet;
};

const isWork = (state: StagedState): state is WorkActivity => (
  state === 'read' || state === 'find' || state === 'edit' || state === 'term'
);

export const createBuddyStage = (host: HTMLElement, look: DressedLook, rhythm: number): BuddyStage => {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  COATS[look.kind][look.coat].forEach((color, index) => {
    if (color) host.style.setProperty(`--r${index + 1}`, color);
  });
  host.style.setProperty('--d', `${(-(rhythm * 0.73 % 4)).toFixed(2)}s`);
  host.style.setProperty('--w', `${(4.6 + rhythm * 0.37 % 1.1).toFixed(2)}s`);

  let pose: Pose | null = null;
  let wanted: StagedState | null = null;
  let hovered = false;
  let watching = false;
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
    root.adoptedStyleSheets = [sheetFor(type)];
    root.innerHTML = markup;
    const element = root.querySelector<HTMLElement>('.v');
    if (!element) throw new Error('A buddy drawing needs a .v element');
    return element;
  };

  const showFront = (state: FrontState) => {
    if (pose?.type !== 'front') {
      const element = mount('front', `<div class="v${BODIES[look.kind].floats ? ' fl' : ''}">${drawFront(look.kind, look.hasHat)}</div>`);
      pose = { type: 'front', element, state, spring: createHoverSpring(element) };
    }
    pose.element.classList.toggle('woke', pose.state === 'queued' && state !== 'queued');
    pose.state = state;
    pose.element.dataset.state = state;
    if (state === 'kids') pose.element.classList.remove('parting');
    pose.element.classList.toggle('helpers', state === 'kids');
  };

  const showWork = (activity: WorkActivity) => {
    const element = mount('work', drawWork(look.kind, activity, look.hasHat));
    if (prefersStillness()) element.classList.add('held');
    element.addEventListener('animationend', (event) => {
      if (event.animationName.startsWith('swing') && !element.classList.contains('in')) element.classList.add('held');
    });
    pose = { type: 'work', element, state: activity, spring: createHoverSpring(element) };
  };

  const showFailed = (instantly: boolean) => {
    const element = mount('failed', drawFailed(look.kind, look.hasHat));
    element.classList.toggle('falls', !instantly);
    const doll = element.querySelector<SVGElement>('.doll');
    if (!doll) throw new Error('A failed buddy needs a .doll element');
    pose = { type: 'failed', element, state: 'failed', motion: createFailedMotion(doll, look.kind) };
    pose.motion.fail(instantly);
  };

  const enter = (state: StagedState) => {
    const first = pose === null;
    host.toggleAttribute('data-leaving', state === 'leave' && pose?.type === 'front');
    host.toggleAttribute('data-fading', state === 'leave' && pose?.type === 'failed');
    if (state === 'failed') showFailed(first);
    else if (isWork(state)) showWork(state);
    else if (state !== 'leave' || pose?.type !== 'failed') showFront(state);
    applyPointer();
  };

  const finishCurrent = (next: StagedState): number => {
    if (!pose || prefersStillness()) return 0;
    if (pose.type === 'work') return putWorkAway(pose.element, pose.state);
    if (pose.type !== 'front' || pose.state !== 'kids') return 0;
    pose.element.classList.remove('helpers');
    pose.element.classList.add('parting');
    return isWork(next) || next === 'failed' ? HELPERS_GONE_MS : HELPERS_LEAVE_BEFORE_CHEER_MS;
  };

  return {
    show: (state) => {
      if (state === wanted) return;
      wanted = state;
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
