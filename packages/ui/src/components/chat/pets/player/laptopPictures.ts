import { LAPTOP_CLIPS, type LaptopClip } from '../model/laptopMoves';
import type { ClipPictures } from './clipLibrary';
import { sheetOf, type LaptopOrder } from './clipProtocol';
import { UNITS_PER_SIZE } from './surface';

export const laptopOrder = (clip: LaptopClip, size: number, density: number): LaptopOrder => {
  const { left, right } = LAPTOP_CLIPS[clip].frame;
  return { look: null, clip, width: Math.round(((right - left) * size * density) / UNITS_PER_SIZE), still: false };
};

export const paintLaptop = (canvas: HTMLCanvasElement, order: LaptopOrder, { first, sheet }: ClipPictures, index: number): void => {
  const image = sheet ?? first;
  const ink = canvas.getContext('2d');
  if (!image || !ink) return;
  const { columns, rows } = sheet ? sheetOf(order) : { columns: 1, rows: 1 };
  const width = image.width / columns;
  const height = image.height / rows;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const cell = sheet ? index : 0;
  ink.clearRect(0, 0, width, height);
  ink.drawImage(image, (cell % columns) * width, Math.floor(cell / columns) * height, width, height, 0, 0, width, height);
};
