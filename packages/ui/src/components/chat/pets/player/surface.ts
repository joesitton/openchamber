import { CLIPS, FLOOR, type ClipName, type Frame } from '../model/clips';
import type { ClipPictures } from './clipLibrary';
import { sheetOf } from './clipProtocol';
import { throwConfetti } from './confetti';

export const UNITS_PER_SIZE = 40;

const framesOfClips: Frame[] = Object.values(CLIPS).map(({ frame }) => frame);
const ROOM: Frame = {
  left: Math.min(...framesOfClips.map(({ left }) => left)),
  right: Math.max(...framesOfClips.map(({ right }) => right)),
  top: Math.max(...framesOfClips.map(({ top }) => top)),
  bottom: Math.min(...framesOfClips.map(({ bottom }) => bottom)),
};

export type Shot = { clip: ClipName; still: boolean; pictures: ClipPictures; index: number; seconds: number };

export type Surface = {
  widthOf: (clip: ClipName) => number;
  keepForFade: () => void;
  paint: (shot: Shot, fadedIn: number) => void;
};

export const createSurface = (canvas: HTMLCanvasElement, size: number): Surface => {
  const density = window.devicePixelRatio || 1;
  const unit = size / UNITS_PER_SIZE;
  const scale = unit * density;
  canvas.width = Math.round((ROOM.right - ROOM.left) * scale);
  canvas.height = Math.round((ROOM.top - ROOM.bottom) * scale);
  Object.assign(canvas.style, {
    width: `${canvas.width / density}px`,
    height: `${canvas.height / density}px`,
    left: `${size / 2 + ROOM.left * unit}px`,
    bottom: `${(ROOM.bottom - FLOOR) * unit}px`,
    transformOrigin: `${-ROOM.left * unit}px ${(ROOM.top - FLOOR) * unit}px`,
  });
  const before = document.createElement('canvas');
  before.width = canvas.width;
  before.height = canvas.height;
  const ink = canvas.getContext('2d');
  const keptInk = before.getContext('2d');

  const drawShot = (into: CanvasRenderingContext2D, { clip, still, pictures: { first, sheet }, index }: Shot) => {
    const image = sheet ?? first;
    if (!image) return;
    const { columns, rows } = sheet ? sheetOf({ clip, still }) : { columns: 1, rows: 1 };
    const width = image.width / columns;
    const height = image.height / rows;
    const cell = sheet ? index : 0;
    const { left, top } = CLIPS[clip].frame;
    into.drawImage(
      image, (cell % columns) * width, Math.floor(cell / columns) * height, width, height,
      Math.round((left - ROOM.left) * scale), Math.round((ROOM.top - top) * scale), width, height,
    );
  };

  const drawConfetti = (into: CanvasRenderingContext2D, { clip, still, seconds }: Shot, inFront: boolean) => {
    if (clip !== 'done' || still) return;
    into.save();
    into.scale(scale, scale);
    into.translate(-ROOM.left, ROOM.top);
    throwConfetti(into, seconds, inFront);
    into.restore();
  };

  return {
    widthOf: (clip) => Math.round((CLIPS[clip].frame.right - CLIPS[clip].frame.left) * scale),
    keepForFade: () => {
      keptInk?.clearRect(0, 0, before.width, before.height);
      keptInk?.drawImage(canvas, 0, 0);
    },
    paint: (shot, fadedIn) => {
      if (!ink) return;
      ink.clearRect(0, 0, canvas.width, canvas.height);
      drawConfetti(ink, shot, false);
      if (fadedIn < 1) {
        ink.globalAlpha = 1 - fadedIn;
        ink.drawImage(before, 0, 0);
        ink.globalCompositeOperation = 'lighter';
        ink.globalAlpha = fadedIn;
      }
      drawShot(ink, shot);
      ink.globalAlpha = 1;
      ink.globalCompositeOperation = 'source-over';
      drawConfetti(ink, shot, true);
    },
  };
};
