import { CLIPS, type Clip, type ClipName, type ModelLook } from '../model/clips';

export type ClipOrder = { look: ModelLook; clip: ClipName; width: number; still: boolean };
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

export const orderKey = ({ look: { kind, coat, hasHat }, clip, width, still }: ClipOrder): string => (
  `${kind}:${coat}:${hasHat ? 'hat' : 'bare'}:${clip}:${width}${still ? ':still' : ''}`
);

export const stillFrameOf = (clip: ClipName): number => {
  const { loops, frames }: Clip = CLIPS[clip];
  return loops ? 0 : frames - 1;
};

export const sheetOf = ({ clip, still }: Pick<ClipOrder, 'clip' | 'still'>) => {
  const frames = still ? 1 : CLIPS[clip].frames;
  const columns = Math.min(frames, SHEET_COLUMNS);
  return { frames, columns, rows: Math.ceil(frames / columns) };
};
