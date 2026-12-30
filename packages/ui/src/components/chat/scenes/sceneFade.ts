import type { ChatSceneStrength } from './sceneIds';

type Span = { start: number; end: number };
type FadeStop = { at: number; shown: number };
type Shown = { beside: number; behind: number };

const EDGE = 46;
const NO_MARGIN = 20;

export const shownAt = (strength: ChatSceneStrength, dark: boolean): Shown => {
  if (strength === 'softer') return { beside: 0.25, behind: 0.04 };
  if (strength === 'soft') return { beside: 0.5, behind: 0.08 };
  return { beside: 1, behind: dark ? 0.13 : 0.12 };
};

export const fadeStops = (width: number, { start, end }: Span, { beside, behind }: Shown): FadeStop[] => {
  const stops: FadeStop[] = [];
  const add = (x: number, shown: number) => stops.push({ at: Math.min(1, Math.max(0, x / width)), shown });
  if (start > NO_MARGIN) {
    add(start - EDGE, beside);
    add(start, behind);
  } else add(0, behind);
  if (end < width - NO_MARGIN) {
    add(end, behind);
    add(end + EDGE, beside);
  } else add(width, behind);
  return stops;
};
