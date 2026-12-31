import { CLIPS, type Clip, type ClipName, type ModelLook } from '../model/clips';
import { LAPTOP_CLIPS, type LaptopClip } from '../model/laptopMoves';

export type PetOrder = { look: ModelLook; clip: ClipName; width: number; still: boolean };
export type LaptopOrder = { look: null; clip: LaptopClip; width: number; still: false };
export type ClipOrder = PetOrder | LaptopOrder;
export type ClipRequest =
  | { type: 'draw'; id: number; order: ClipOrder; isAhead: boolean }
  | { type: 'hurry'; id: number }
  | { type: 'drop'; id: number };
export type ClipReply =
  | { type: 'cannotDraw' }
  | { type: 'saved'; id: number }
  | { type: 'first'; id: number; picture: ImageBitmap }
  | { type: 'sheet'; id: number; sheet: ImageBitmap }
  | { type: 'failed'; id: number; message: string };

const SHEET_COLUMNS = 8;

export const orderKey = ({ look, clip, width, still }: ClipOrder): string => (
  look ? `${look.kind}:${look.coat}:${look.hasHat ? 'hat' : 'bare'}:${clip}:${width}${still ? ':still' : ''}` : `laptop:${clip}:${width}`
);

const isLaptopClip = (clip: ClipName | LaptopClip): clip is LaptopClip => clip in LAPTOP_CLIPS;

export const stillFrameOf = (clip: ClipName): number => {
  const { loops, frames }: Clip = CLIPS[clip];
  return loops ? 0 : frames - 1;
};

export const sheetOf = ({ clip, still }: Pick<ClipOrder, 'clip' | 'still'>) => {
  const { frames: all } = isLaptopClip(clip) ? LAPTOP_CLIPS[clip] : CLIPS[clip];
  const frames = still ? 1 : all;
  const columns = Math.min(frames, SHEET_COLUMNS);
  return { frames, columns, rows: Math.ceil(frames / columns) };
};
