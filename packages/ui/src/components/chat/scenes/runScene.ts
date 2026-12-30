import { afterDelay } from '@/lib/timing/afterDelay';
import { onNextFrame } from '@/lib/timing/onNextFrame';
import { fadeStops, shownAt } from './sceneFade';
import { TAU, type Scene, type SceneFactory, type SceneStage } from './scene';
import { DENSITY_SHARE, type ChatSceneDensity, type ChatSceneStrength } from './sceneIds';

const COMPOSER = '[data-theme-part="composer"]';
const STATUS_COLUMN = '[data-theme-part="work-status"].oc-status-column';
const STATUS_CARD = '[data-work-status-section]';

const STRIPS = 12;
const STRIP_HEIGHT = 4;

const FRAME_DELAY_MS = 28;
const STILL_CHECK_MS = 500;
const LONGEST_STEP = 0.05;
const MEASURE_EVERY = 15;
const WARM_UP_STEPS = 120;
const RESIZE_SETTLE_MS = 120;
const LANE_PADDING = 6;
const MAX_PIXEL_RATIO = 1.5;

type SceneRunOptions = {
  canvas: HTMLCanvasElement;
  frame: HTMLElement;
  createScene: SceneFactory;
  dark: boolean;
  strength: ChatSceneStrength;
  density: ChatSceneDensity;
  still: boolean;
};

export type SceneRun = {
  setActive(active: boolean): void;
  setWorking(working: boolean): void;
  setStrength(strength: ChatSceneStrength): void;
  setDensity(density: ChatSceneDensity): void;
  react(): void;
  stop(): void;
};

export function runScene({ canvas, frame, createScene, dark, strength: firstStrength, density, still }: SceneRunOptions): SceneRun | null {
  const context = canvas.getContext('2d');
  if (!context) return null;

  const stage: SceneStage = { width: 1, height: 1, dark, liveliness: 0, density: DENSITY_SHARE[density], pointer: null, lane: { start: 0, end: 1 }, ledge: null };
  let strength = firstStrength;
  let scene: Scene | null = null;
  let builtArea = 0;
  let textFade: CanvasGradient | null = null;
  let cardsFade: { fill: CanvasGradient; bottom: number } | null = null;
  let fadeKey = '';
  let ripples: { x: number; y: number; age: number }[] = [];
  let working = false;
  let active = false;
  let stopped = false;
  let cancelNext = () => {};
  let cancelResize = () => {};
  let last = 0;
  let framesUntilMeasure = 0;

  const gradientOf = (stops: ReturnType<typeof fadeStops>) => {
    const gradient = context.createLinearGradient(0, 0, stage.width, 0);
    for (const { at, shown } of stops) gradient.addColorStop(at, `rgba(0, 0, 0, ${1 - shown})`);
    return gradient;
  };

  const updateFades = (cards: { start: number; end: number; bottom: number } | null) => {
    const key = JSON.stringify([stage.width, stage.lane, cards, strength]);
    if (key === fadeKey) return;
    fadeKey = key;
    const shown = shownAt(strength, dark);
    textFade = gradientOf(fadeStops(stage.width, stage.lane, shown));
    cardsFade = cards && { bottom: cards.bottom, fill: gradientOf(fadeStops(stage.width, cards, { beside: 1, behind: shown.behind / shown.beside })) };
  };

  const measureCards = (box: DOMRect) => {
    const column = frame.querySelector(STATUS_COLUMN);
    const place = column?.getBoundingClientRect();
    if (!column || !place || place.width === 0) return null;
    const last = column.querySelector(STATUS_CARD)?.parentElement?.lastElementChild?.getBoundingClientRect();
    const bottom = Math.min(place.bottom, last?.bottom ?? place.bottom);
    return { start: place.left - box.left, end: place.right - box.left, bottom: Math.round(bottom - box.top) };
  };

  const measure = () => {
    const box = frame.getBoundingClientRect();
    const composer = frame.querySelector(COMPOSER)?.getBoundingClientRect();
    if (composer && composer.width > 0) {
      const start = composer.left - box.left;
      const end = composer.right - box.left;
      stage.lane = { start: start - LANE_PADDING, end: end + LANE_PADDING };
      stage.ledge = still ? null : { start, end, top: composer.top - box.top };
    } else {
      stage.lane = { start: 0, end: stage.width };
      stage.ledge = null;
    }
    updateFades(measureCards(box));
  };

  const resize = () => {
    const width = frame.clientWidth;
    const height = frame.clientHeight;
    if (width === 0 || height === 0) return false;
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    stage.width = width;
    stage.height = height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return true;
  };

  const build = () => {
    scene = createScene(stage);
    builtArea = stage.width * stage.height;
    for (let i = 0; i < WARM_UP_STEPS; i++) scene.step(LONGEST_STEP);
  };

  const fadeBehindText = () => {
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'destination-out';
    if (textFade) {
      context.fillStyle = textFade;
      context.fillRect(0, 0, stage.width, stage.height);
    }
    if (cardsFade) {
      context.fillStyle = cardsFade.fill;
      context.fillRect(0, 0, stage.width, cardsFade.bottom);
      for (let i = 0; i < STRIPS; i++) {
        context.globalAlpha = 1 - (i + 1) / (STRIPS + 1);
        context.fillRect(0, cardsFade.bottom + i * STRIP_HEIGHT, stage.width, STRIP_HEIGHT);
      }
    }
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
  };

  const draw = () => {
    if (!scene) return;
    context.globalAlpha = 1;
    context.clearRect(0, 0, stage.width, stage.height);
    scene.draw(context);
    context.strokeStyle = dark ? '#ffffff' : '#6c6459';
    context.lineWidth = 2;
    for (const ripple of ripples) {
      context.globalAlpha = (1 - ripple.age) * 0.4;
      context.beginPath();
      context.arc(ripple.x, ripple.y, ripple.age * stage.width * 0.75, 0, TAU);
      context.stroke();
    }
    fadeBehindText();
    scene.drawOnLedge?.(context);
  };

  const tick = (now: number) => {
    if (framesUntilMeasure-- <= 0) {
      framesUntilMeasure = MEASURE_EVERY;
      measure();
    }
    const seconds = Math.min(LONGEST_STEP, Math.max(0, (now - last) / 1000));
    last = now;
    stage.liveliness += ((working ? 1 : 0) - stage.liveliness) * Math.min(1, seconds * 1.6);
    for (const ripple of ripples) ripple.age += seconds * 0.8;
    ripples = ripples.filter((ripple) => ripple.age < 1);
    scene?.step(seconds);
    draw();
    schedule();
  };

  const followText = () => {
    const before = fadeKey;
    measure();
    if (fadeKey !== before) draw();
    schedule();
  };

  const schedule = () => {
    cancelNext = afterDelay(still ? STILL_CHECK_MS : FRAME_DELAY_MS, () => {
      cancelNext = onNextFrame(still ? followText : tick);
    });
  };

  const settleSize = () => {
    if (!resize()) return;
    measure();
    const area = stage.width * stage.height;
    if (!scene || still || area > builtArea * 1.5 || area < builtArea / 1.5) build();
    draw();
  };

  const observer = new ResizeObserver(() => {
    if (frame.clientWidth === stage.width && frame.clientHeight === stage.height) return;
    cancelResize();
    cancelResize = afterDelay(RESIZE_SETTLE_MS, settleSize);
  });

  const onPointerMove = (event: PointerEvent) => {
    const box = frame.getBoundingClientRect();
    stage.pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const onPointerLeave = () => { stage.pointer = null; };

  settleSize();
  observer.observe(frame);
  if (!still) {
    frame.addEventListener('pointermove', onPointerMove, { passive: true });
    frame.addEventListener('pointerleave', onPointerLeave);
  }

  return {
    setActive(next) {
      if (stopped || next === active) return;
      active = next;
      if (!active) {
        cancelNext();
        return;
      }
      last = performance.now();
      framesUntilMeasure = 0;
      schedule();
    },
    setWorking(next) {
      working = next;
    },
    setStrength(next) {
      if (next === strength) return;
      strength = next;
      measure();
      draw();
    },
    setDensity(next) {
      if (DENSITY_SHARE[next] === stage.density) return;
      stage.density = DENSITY_SHARE[next];
      if (!scene) return;
      build();
      draw();
    },
    react() {
      if (still || !active || !scene) return;
      const { ledge } = stage;
      if (ledge) ripples.push({ x: (ledge.start + ledge.end) / 2, y: ledge.top, age: 0 });
      scene.react();
    },
    stop() {
      stopped = true;
      scene = null;
      cancelNext();
      cancelResize();
      observer.disconnect();
      frame.removeEventListener('pointermove', onPointerMove);
      frame.removeEventListener('pointerleave', onPointerLeave);
    },
  };
}
