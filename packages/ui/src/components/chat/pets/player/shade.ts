import { CLIPS, FLOOR, type ClipName, type Frame } from '../model/clips';

const framesOfClips: Frame[] = Object.values(CLIPS).map(({ frame }) => frame);
export const ROOM: Frame = {
  left: Math.min(...framesOfClips.map(({ left }) => left)),
  right: Math.max(...framesOfClips.map(({ right }) => right)),
  top: Math.max(...framesOfClips.map(({ top }) => top)),
  bottom: Math.min(...framesOfClips.map(({ bottom }) => bottom)),
};
export const SHADE_WIDTH = ROOM.right - ROOM.left;

type Cell = { image: CanvasImageSource; x: number; y: number; width: number; height: number };
type Ink = Pick<CanvasRenderingContext2D, 'globalAlpha' | 'globalCompositeOperation' | 'fillStyle' | 'clearRect' | 'fillRect'> & {
  drawImage: (image: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, x: number, y: number, width: number, height: number) => void;
};

const LOWEST = FLOOR - 2;
const WEIGHTS = [0.6, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1];

export const paintShade = (ink: Ink, clip: ClipName, { image, x, y, width, height }: Cell): void => {
  const { left, right, top, bottom } = CLIPS[clip].frame;
  const slice = height / (top - bottom);
  ink.clearRect(0, 0, SHADE_WIDTH, 1);
  WEIGHTS.forEach((weight, above) => {
    ink.globalAlpha = weight;
    ink.drawImage(image, x, y + (top - LOWEST - above - 1) * slice, width, slice, left - ROOM.left, 0, right - left, 1);
  });
  ink.globalAlpha = 1;
  ink.globalCompositeOperation = 'source-in';
  ink.fillStyle = '#000';
  ink.fillRect(0, 0, SHADE_WIDTH, 1);
  ink.globalCompositeOperation = 'source-over';
};
