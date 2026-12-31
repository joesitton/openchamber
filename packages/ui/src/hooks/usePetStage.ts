import React from 'react';

import type { DressedLook } from '@/components/chat/pets/petState';
import type { StagedState } from '@/components/chat/pets/player/clipPlan';
import { createPetStage, type PetStage, type ThrowMoment } from '@/components/chat/pets/player/stage';
import { useLatestRef } from './useLatestRef';

type Options = { look: DressedLook; state: StagedState; hovered: boolean; watching: boolean; still?: boolean; helpers?: number; scene?: string; dropsIn?: boolean; blinks?: boolean; onThrow?: (moment: ThrowMoment) => void };

export const usePetStage = ({ look: { kind, coat, hasHat }, state, hovered, watching, still = false, helpers = 0, scene, dropsIn = false, blinks = false, onThrow }: Options, createStage = createPetStage) => {
  const hostRef = React.useRef<HTMLSpanElement>(null);
  const [stage, setStage] = React.useState<PetStage | null>(null);
  const lookKey = `${kind}:${coat}:${hasHat}`;
  const arrivingLook = React.useRef(dropsIn ? lookKey : null);
  const shownScene = React.useRef(scene);
  const latestOnThrow = useLatestRef(onThrow);
  const throws = onThrow !== undefined;

  React.useLayoutEffect(() => {
    if (!hostRef.current) return;
    if (arrivingLook.current !== lookKey) arrivingLook.current = null;
    const created = createStage(hostRef.current, { kind, coat, hasHat }, {
      dropsIn: arrivingLook.current !== null, blinks, onThrow: throws ? (moment) => latestOnThrow.current?.(moment) : undefined,
    });
    setStage(created);
    return () => created.destroy();
  }, [blinks, coat, createStage, hasHat, kind, latestOnThrow, lookKey, throws]);
  React.useLayoutEffect(() => stage?.still(still), [stage, still]);
  React.useLayoutEffect(() => stage?.helpers(helpers), [helpers, stage]);
  React.useLayoutEffect(() => {
    stage?.show(state, shownScene.current !== scene);
    shownScene.current = scene;
  }, [scene, stage, state]);
  React.useLayoutEffect(() => stage?.hover(hovered), [hovered, stage]);
  React.useLayoutEffect(() => stage?.watch(watching), [stage, watching]);

  return { hostRef };
};
