import { afterDelay } from '@/lib/timing/afterDelay';
import { canKick, CLIPS, FLOOR, headTop, type Clip, type ClipName, type ModelLook } from '../model/clips';
import { LET_GO_S } from '../model/laptopMoves';
import { prefersStillness } from '../motion';
import { borrowClip, prepareClip, type BorrowedClip } from './clipLibrary';
import { clipFor, endOf, frameAt, isThrow, planChange, type StagedState, type Step } from './clipPlan';
import type { PetOrder } from './clipProtocol';
import { createHoverSpring } from './hoverSpring';
import { joinLoopClock } from './loopClock';
import { STAGE_MARKUP, STAGE_STYLES } from './overlays';
import { createSurface, UNITS_PER_SIZE, type Surface } from './surface';
import { joinTicker, leaveTicker } from './ticker';

export type PetStage = {
  show: (state: StagedState, arriving?: boolean) => void;
  helpers: (count: number) => void;
  hover: (on: boolean) => void;
  watch: (on: boolean) => void;
  still: (on: boolean) => void;
  destroy: () => void;
};
export type ThrowMoment = 'letsGo' | 'over';
type Options = {
  dropsIn?: boolean;
  blinks?: boolean;
  onThrow?: (moment: ThrowMoment) => void;
  borrow?: (order: PetOrder, onChange: () => void) => BorrowedClip;
  prepare?: (order: PetOrder) => void;
};
type Playing = { step: Step; still: boolean; clip: BorrowedClip; elapsed: number };

const FADE_S = 0.16;
const WAIT_FOR_TRANSITION_S = 0.7;
const WAIT_FOR_ARRIVAL_S = 1.5;
const BLINK_AFTER_MS = { least: 3_000, most: 7_000 };
const BLINKS_TWICE = 0.2;
const SECOND_BLINK_MS = CLIPS.blink.seconds * 1000 + 120;
const HEIGHT_PER_SIZE = 36;
const SHADELESS_HEIGHT = 12;
const ENDINGS = ['done', 'failed'] as const;
const ENDS_SOON: ReadonlySet<StagedState> = new Set(['think', 'read', 'find', 'edit', 'term', 'kids', 'needs', 'blocked', 'queued']);

let sheet: CSSStyleSheet | null = null;
const styles = (): CSSStyleSheet => {
  if (sheet) return sheet;
  sheet = new CSSStyleSheet();
  sheet.replaceSync(STAGE_STYLES);
  return sheet;
};

const isTransition = (clip: ClipName): boolean => endOf({ clip, backwards: false }) !== clip;
const loops = (clip: ClipName): boolean => {
  const { loops: comesRound }: Clip = CLIPS[clip];
  return comesRound;
};

export const createPetStage = (host: HTMLElement, look: ModelLook, { dropsIn = false, blinks = false, onThrow, borrow = borrowClip, prepare = prepareClip }: Options = {}): PetStage => {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = [styles()];
  root.innerHTML = STAGE_MARKUP;
  const view = root.querySelector<HTMLElement>('.v');
  const lift = root.querySelector<HTMLElement>('.lift');
  const canvas = root.querySelector<HTMLCanvasElement>('.lift canvas');
  const shade = root.querySelector<HTMLCanvasElement>('.shade');
  if (!view || !lift || !canvas || !shade) throw new Error('A pet stage needs its markup');
  view.style.setProperty('--head', String(headTop(look.kind, look.hasHat)));

  const spring = createHoverSpring();
  const transitions = new Map<ClipName, BorrowedClip>();
  let surface: Surface | null = null;
  let size = 0;
  let density = 0;
  let sameDensity: MediaQueryList | null = null;
  let wanted: StagedState | null = null;
  let playing: Playing | null = null;
  let pending: Playing | null = null;
  let waited = 0;
  let isArrivalDue = dropsIn;
  let skipsTransition = false;
  let isBlinkDue = false;
  let cancelBlink: (() => void) | null = null;
  let isInstant = true;
  let isHovered = false;
  let isWatching = false;
  let isStill = false;
  let helpers = 0;
  let faded = 1;
  let paintedIndex = -1;
  let leaveClock: (() => void) | null = null;

  const isLifted = () => isHovered && !isWatching;
  const goal = (): ClipName | null => (wanted === null ? null : clipFor(wanted, helpers, isLifted()));
  const stillFor = (clip: ClipName): boolean => prefersStillness() || (loops(clip) ? isStill : isInstant && !isTransition(clip) && !isThrow(clip));
  const isOver = ({ step, still, elapsed }: Playing): boolean => still || frameAt(step, elapsed * 1000).isOver;

  const nextStep = (): Step | null => {
    const to = goal();
    if (!to) return null;
    const direct: Step = { clip: to, backwards: false };
    const skips = skipsTransition || prefersStillness();
    if (!playing) return isArrivalDue && !skips ? { clip: 'arrives', backwards: false } : direct;
    const { step: { clip }, still } = playing;
    if (isTransition(clip)) return isOver(playing) ? planChange(endOf(playing.step), to)[0] : null;
    if (clip === to && isBlinkDue) return { clip: 'blink', backwards: false };
    if (clip === to) return loops(clip) && still !== stillFor(clip) ? direct : null;
    return skips || isInstant ? direct : planChange(clip, to)[0];
  };

  const take = (step: Step): Playing => {
    const still = stillFor(step.clip);
    const order = { look, clip: step.clip, width: surface?.widthOf(step.clip) ?? 1, still };
    const kept = transitions.get(step.clip);
    const clip = kept ?? borrow(order, wake);
    if (!kept && isTransition(step.clip)) transitions.set(step.clip, clip);
    return { step, still, clip, elapsed: 0 };
  };
  const release = (part: Playing | null) => {
    if (part && !isTransition(part.step.clip)) part.clip.giveBack();
  };

  const paint = () => {
    if (!surface || !playing) return;
    const { step, still, clip, elapsed } = playing;
    const { index } = still ? { index: 0 } : frameAt(step, elapsed * 1000);
    paintedIndex = index;
    surface.paint({ clip: step.clip, still, pictures: clip.pictures, index, seconds: elapsed }, faded);
  };
  const labelState = () => {
    const isSettled = playing !== null && !isTransition(playing.step.clip) && playing.step.clip === goal();
    view.dataset.state = isSettled && wanted ? wanted : '';
    view.classList.toggle('lifted', isLifted());
  };

  const prepareNext = () => {
    if (!surface || !wanted || !ENDS_SOON.has(wanted) || isStill || prefersStillness()) return;
    const throws: ClipName[] = onThrow && wanted === 'term' ? ['toss', ...(canKick(look.kind) ? ['kick'] as const : [])] : [];
    for (const clip of [...ENDINGS, ...throws]) prepare({ look, clip, width: surface.widthOf(clip), still: false });
  };
  const tellThrow = (seconds: number) => {
    if (!playing || !isThrow(playing.step.clip)) return;
    const { elapsed } = playing;
    const passes = (moment: number) => elapsed >= moment && elapsed - seconds < moment;
    if (passes(LET_GO_S)) onThrow?.('letsGo');
    if (passes(CLIPS[playing.step.clip].seconds)) onThrow?.('over');
  };

  const startNext = (next: Playing) => {
    const fades = playing !== null && !isTransition(playing.step.clip) && !isTransition(next.step.clip) && !prefersStillness();
    if (fades) surface?.keepForFade();
    faded = fades ? 0 : 1;
    release(playing);
    playing = next;
    pending = null;
    waited = 0;
    isArrivalDue = false;
    skipsTransition = false;
    isBlinkDue = false;
    paint();
    prepareNext();
  };

  const decide = () => {
    const step = nextStep();
    if (!step) {
      release(pending);
      pending = null;
      return;
    }
    const isSame = pending !== null && pending.step.clip === step.clip && pending.step.backwards === step.backwards && pending.still === stillFor(step.clip);
    if (!isSame) {
      release(pending);
      waited = 0;
      pending = take(step);
    }
    if (!pending) return;
    const { first, sheet: whole } = pending.clip.pictures;
    if (whole ?? (isTransition(step.clip) ? null : first)) startNext(pending);
  };

  const skipLateTransition = (seconds: number) => {
    if (!pending || !isTransition(pending.step.clip)) return;
    waited += seconds;
    if (waited < (pending.step.clip === 'arrives' ? WAIT_FOR_ARRIVAL_S : WAIT_FOR_TRANSITION_S)) return;
    if (isBlinkDue) isBlinkDue = false;
    else skipsTransition = true;
    decide();
  };

  const moves = (): boolean => {
    if (!spring.isCalm() || faded < 1) return true;
    if (pending && isTransition(pending.step.clip)) return true;
    return playing !== null && playing.clip.pictures.sheet !== null && !isOver(playing);
  };

  const advance = (seconds: number): boolean => {
    if (!prefersStillness()) {
      const height = spring.advance(seconds);
      lift.style.transform = `translateY(calc(var(--size) * ${(-height / HEIGHT_PER_SIZE).toFixed(4)}))`;
      shade.style.opacity = Math.max(0, 1 - height / SHADELESS_HEIGHT).toFixed(3);
    }
    if (!host.hasAttribute('data-paused') && playing?.clip.pictures.sheet) {
      playing.elapsed += seconds;
      tellThrow(seconds);
    }
    skipLateTransition(seconds);
    const wasFading = faded < 1;
    faded = Math.min(1, faded + seconds / FADE_S);
    decide();
    if (playing && (wasFading || (!playing.still && frameAt(playing.step, playing.elapsed * 1000).index !== paintedIndex))) paint();
    labelState();
    return !prefersStillness() && moves();
  };

  function wake() {
    if (!surface) return;
    decide();
    paint();
    labelState();
    if (!prefersStillness() && moves()) joinTicker(advance);
  }

  const canBlink = (): boolean => (
    playing !== null && playing.still && playing.step.clip === 'stand' && goal() === 'stand' && !prefersStillness()
    && !host.hasAttribute('data-paused') && document.visibilityState === 'visible'
  );
  const blinkAfter = (milliseconds: number) => {
    cancelBlink?.();
    cancelBlink = afterDelay(milliseconds, () => {
      const blinksNow = canBlink();
      if (blinksNow) {
        isBlinkDue = true;
        wake();
      }
      const { least, most } = BLINK_AFTER_MS;
      blinkAfter(blinksNow && Math.random() < BLINKS_TWICE ? SECOND_BLINK_MS : least + Math.random() * (most - least));
    });
  };
  const stopBlinking = () => {
    cancelBlink?.();
    cancelBlink = null;
    isBlinkDue = false;
  };

  const resize = () => {
    if (host.offsetWidth === size && window.devicePixelRatio === density) return;
    if (window.devicePixelRatio !== density) {
      density = window.devicePixelRatio;
      sameDensity?.removeEventListener('change', resize);
      sameDensity = window.matchMedia(`(resolution: ${density}dppx)`);
      sameDensity.addEventListener('change', resize);
    }
    size = host.offsetWidth;
    if (playing) isInstant = true;
    release(playing);
    release(pending);
    for (const clip of transitions.values()) clip.giveBack();
    transitions.clear();
    playing = null;
    pending = null;
    faded = 1;
    surface = size > 0 ? createSurface(canvas, shade, size) : null;
    wake();
  };
  const resized = new ResizeObserver(resize);
  resized.observe(host);

  const applyPointer = () => {
    spring.set(isHovered, isWatching);
    isInstant = true;
    wake();
  };

  resize();
  return {
    show: (state, arriving = false) => {
      host.toggleAttribute('data-leaving', state === 'leave' && wanted !== 'failed');
      host.toggleAttribute('data-fading', state === 'leave' && wanted === 'failed');
      if (state === wanted || (state === 'leave' && wanted !== null)) return;
      if (state === 'ready' && (wanted === 'idle' || wanted === 'done')) return;
      isInstant = arriving || wanted === null;
      wanted = state;
      wake();
    },
    helpers: (count) => {
      helpers = count;
      wake();
    },
    hover: (on) => {
      if (on === isHovered) return;
      isHovered = on;
      applyPointer();
    },
    watch: (on) => {
      if (on === isWatching) return;
      isWatching = on;
      applyPointer();
    },
    still: (on) => {
      isStill = on;
      if (!on) stopBlinking();
      else if (blinks && !cancelBlink) blinkAfter(BLINK_AFTER_MS.least);
      host.toggleAttribute('data-still', on);
      if (on || prefersStillness()) {
        leaveClock?.();
        leaveClock = null;
      } else {
        leaveClock ??= joinLoopClock(host, root);
      }
      wake();
    },
    destroy: () => {
      stopBlinking();
      resized.disconnect();
      sameDensity?.removeEventListener('change', resize);
      leaveTicker(advance);
      leaveClock?.();
      release(playing);
      release(pending);
      for (const clip of transitions.values()) clip.giveBack();
      transitions.clear();
      playing = null;
      pending = null;
      surface = null;
    },
  };
};

const SHOWN_BELOW_EYES = 6.5;
export const sinkBelowEdge = (eyeLevel: number): number => (eyeLevel - SHOWN_BELOW_EYES - FLOOR) / UNITS_PER_SIZE;
