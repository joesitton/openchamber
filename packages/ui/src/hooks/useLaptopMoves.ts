import React from 'react';
import { flushSync } from 'react-dom';

import type { ModelKind } from '@/components/chat/pets/model/clips';
import type { LaptopFace } from '@/components/chat/pets/model/laptopMoves';
import { prefersStillness } from '@/components/chat/pets/motion';
import { dropLaptop, hopLaptop, prepareLaptops, throwLaptop } from '@/components/chat/pets/player/laptopRow';
import { useLatestRef } from './useLatestRef';
import type { Release } from './useLaptopThrow';

type Options = {
  id: string;
  arrives: boolean;
  leaving: boolean;
  release: Release | null;
  place: number;
  front: number;
  size: number;
  face: LaptopFace;
  thrower: { id: string; kind: ModelKind };
  onLanded: (id: string) => void;
};

export const useLaptopMoves = ({ id, arrives, leaving, release, place, front, size, face, thrower, onLanded }: Options) => {
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const shownPlace = React.useRef(place);
  const latest = useLatestRef({ face, front, size, thrower });
  const isAway = arrives || leaving;

  React.useEffect(() => {
    const row = buttonRef.current?.parentElement;
    if (!arrives || !release || !row) return;
    const { thrower: { id: petId, kind }, ...drawn } = latest.current;
    const pet = row.closest('[data-own-pets]')?.querySelector<HTMLElement>(`[data-pet-id="${CSS.escape(petId)}"]`);
    if (!pet || prefersStillness()) {
      onLanded(id);
      return;
    }
    const showLanded = () => flushSync(() => onLanded(id));
    return throwLaptop({ element: row, size: drawn.size, front: drawn.front }, { ...release, pet, kind, place: shownPlace.current, onLanded: showLanded });
  }, [arrives, id, latest, onLanded, release]);

  React.useLayoutEffect(() => {
    const row = buttonRef.current?.parentElement;
    if (!leaving || !row) return;
    const drawn = latest.current;
    dropLaptop({ element: row, size: drawn.size, front: drawn.front }, drawn.face, shownPlace.current);
  }, [latest, leaving]);

  React.useLayoutEffect(() => {
    const button = buttonRef.current;
    if (isAway || !button?.parentElement) return;
    const was = shownPlace.current;
    shownPlace.current = place;
    if (was !== place) hopLaptop(button, { element: button.parentElement, size, front }, was, place);
  }, [front, isAway, place, size]);

  return buttonRef;
};

export const usePreparedLaptops = (size: number): void => {
  React.useEffect(() => prepareLaptops(size), [size]);
};
