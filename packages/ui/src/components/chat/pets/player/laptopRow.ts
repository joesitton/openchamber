import type { ModelKind } from '../model/clips';
import {
  flightAt, flightSeconds, heightOnEdge, LAPTOP_BOX, LAPTOP_CLIPS, placeInRow, RESTS_AT, thrownFrom, tumbleAt, TUMBLES_FROM,
  type LaptopClip, type LaptopFace, type Throw,
} from '../model/laptopMoves';
import { prefersStillness } from '../motion';
import { borrowClip, prepareClip } from './clipLibrary';
import type { ThrowAct } from './clipPlan';
import { laptopOrder, paintLaptop } from './laptopPictures';
import { UNITS_PER_SIZE } from './surface';
import { joinTicker, leaveTicker } from './ticker';

type Row = { element: HTMLElement; size: number; front: number };
type Point = { x: number; y: number };
type Move = { clip: LaptopClip; layer: number; seconds: number; wait: number; fades: boolean; at: (share: number) => Point; onEnd: () => void };

const FALL_CLIPS = { terminal: 'terminalFalls', good: 'goodFalls', bad: 'badFalls' } as const satisfies Record<LaptopFace, LaptopClip>;
const IN_FRONT = 5;
const FADES_AFTER = 0.8;
const HOP_MS = 280;
const NEXT_HOP_MS = 70;
const NEXT_FLIGHT_S = 0.12;
const FAR_HOP = 20;

export const layerOf = (place: number, front: number): number => (place < front ? 1 : front - place);
const ahead = (element: HTMLElement): number => (getComputedStyle(element).direction === 'rtl' ? -1 : 1);

const playMove = ({ element, size }: Row, { clip, layer, seconds, wait, fades, at, onEnd }: Move): (() => void) => {
  const canvas = document.createElement('canvas');
  const { frame, frames } = LAPTOP_CLIPS[clip];
  const unit = size / UNITS_PER_SIZE;
  const way = ahead(element);
  canvas.className = 'oc-laptop-moving';
  Object.assign(canvas.style, { width: `${(frame.right - frame.left) * unit}px`, height: `${(frame.top - frame.bottom) * unit}px`, zIndex: String(layer) });
  element.append(canvas);
  const order = laptopOrder(clip, size, window.devicePixelRatio || 1);
  const borrowed = borrowClip(order, () => undefined);
  let elapsed = -wait;
  let isStopped = false;

  const clear = () => {
    borrowed.giveBack();
    canvas.remove();
  };
  const stop = () => {
    if (isStopped) return;
    isStopped = true;
    leaveTicker(advance);
    clear();
  };
  const advance = (passed: number): boolean => {
    if (!canvas.isConnected) {
      stop();
      return false;
    }
    elapsed += passed;
    if (elapsed < 0) return true;
    const share = Math.min(1, elapsed / seconds);
    if (share === 1) {
      isStopped = true;
      onEnd();
      clear();
      return false;
    }
    const { x, y } = at(share);
    canvas.style.transform = `translate(${(way * (x + frame.left) * unit).toFixed(2)}px,${(-heightOnEdge(y + frame.bottom) * unit).toFixed(2)}px) scaleX(${way})`;
    if (fades) canvas.style.opacity = String(Math.min(1, (1 - share) / (1 - FADES_AFTER)));
    paintLaptop(canvas, order, borrowed.pictures, Math.round(share * (frames - 1)));
    return true;
  };
  joinTicker(advance);
  return stop;
};

type Flight = { pet: HTMLElement; kind: ModelKind; act: ThrowAct; order: number; place: number; onLanded: () => void };

export const throwLaptop = (row: Row, { pet, kind, act, order, place, onLanded }: Flight): (() => void) => {
  const { element, size, front } = row;
  const how: Throw = act === 'toss' ? 'tossed' : place === 0 ? 'kicked' : 'lobbed';
  const box = element.getBoundingClientRect();
  const { left, width } = pet.getBoundingClientRect();
  const middle = left + width / 2;
  const petAt = ((ahead(element) === 1 ? middle - box.left : box.right - middle) * UNITS_PER_SIZE) / size;
  const hand = thrownFrom(kind, how);
  const from = { x: petAt + hand.x, y: hand.y };
  const to = { x: RESTS_AT.x + placeInRow(place, front) - LAPTOP_BOX.left, y: RESTS_AT.y };
  return playMove(row, {
    clip: how, layer: layerOf(place, front), seconds: flightSeconds(how, place), wait: order * NEXT_FLIGHT_S, fades: false,
    at: (share) => flightAt(how, place, from, to, share), onEnd: onLanded,
  });
};

export const dropLaptop = (row: Row, face: LaptopFace, place: number): void => {
  if (prefersStillness()) return;
  const clip = FALL_CLIPS[face];
  const { seconds } = LAPTOP_CLIPS[clip];
  const from = { x: TUMBLES_FROM.x + placeInRow(place, row.front) - LAPTOP_BOX.left, y: TUMBLES_FROM.y };
  playMove(row, {
    clip, layer: IN_FRONT, seconds, wait: 0, fades: true, onEnd: () => undefined,
    at: (share) => {
      const { moved } = tumbleAt(share * seconds);
      return { x: from.x + moved.x, y: from.y + moved.y };
    },
  });
};

export const hopLaptop = (laptop: HTMLElement, { size, front }: Row, was: number, place: number): void => {
  if (prefersStillness()) return;
  const unit = size / UNITS_PER_SIZE;
  const distance = placeInRow(was, front) - placeInRow(place, front);
  const timing = { duration: HOP_MS, delay: place * NEXT_HOP_MS, fill: 'backwards' } as const;
  const [before, after] = [layerOf(was, front), layerOf(place, front)];
  for (const animation of laptop.getAnimations()) animation.cancel();
  laptop.animate([{ zIndex: before }, { zIndex: before, offset: 0.6 }, { zIndex: after, offset: 0.61 }, { zIndex: after }], timing);
  laptop.animate([{ translate: `${ahead(laptop) * distance * unit}px 0` }, { translate: '0 0' }], timing);
  laptop.animate([
    { transform: 'none', easing: 'cubic-bezier(.2,.6,.5,1)' },
    { transform: `translateY(${(Math.abs(distance) > FAR_HOP ? -7 : -3) * unit}px)`, easing: 'cubic-bezier(.5,0,.8,.4)' },
    { transform: 'none' },
  ], timing);
};

export const prepareLaptops = (size: number): void => {
  if (prefersStillness()) return;
  for (const clip of ['tossed', 'kicked', 'lobbed', 'goodFalls', 'badFalls', 'terminalFalls'] as const) {
    prepareClip(laptopOrder(clip, size, window.devicePixelRatio || 1));
  }
};
