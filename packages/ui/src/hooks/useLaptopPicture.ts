import React from 'react';

import type { LaptopFace } from '@/components/chat/pets/model/laptopMoves';
import { borrowClip } from '@/components/chat/pets/player/clipLibrary';
import { laptopOrder, paintLaptop } from '@/components/chat/pets/player/laptopPictures';

const readDensity = (): number => window.devicePixelRatio || 1;
const watchDensity = (onChange: () => void): (() => void) => {
  const same = window.matchMedia(`(resolution: ${readDensity()}dppx)`);
  same.addEventListener('change', onChange);
  return () => same.removeEventListener('change', onChange);
};

export const useLaptopPicture = (face: LaptopFace, size: number, index: number) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const density = React.useSyncExternalStore(React.useCallback((onChange) => watchDensity(onChange), []), readDensity);
  const shownIndex = React.useRef(index);
  const paint = React.useRef<() => void>(() => undefined);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const order = laptopOrder(face, size, density);
    const { pictures, giveBack } = borrowClip(order, () => paint.current());
    paint.current = () => paintLaptop(canvas, order, pictures, shownIndex.current);
    paint.current();
    return () => {
      paint.current = () => undefined;
      giveBack();
    };
  }, [density, face, size]);
  React.useEffect(() => {
    shownIndex.current = index;
    paint.current();
  }, [index]);

  return canvasRef;
};
