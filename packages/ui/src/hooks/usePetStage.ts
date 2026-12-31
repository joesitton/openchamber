import React from 'react';

import type { DressedLook } from '@/components/chat/pets/petState';
import type { StagedState } from '@/components/chat/pets/player/clipPlan';
import { createPetStage, type PetStage } from '@/components/chat/pets/player/stage';

type Options = { look: DressedLook; state: StagedState; hovered: boolean; watching: boolean; still?: boolean; helpers?: number; scene?: string; dropsIn?: boolean };

export const usePetStage = ({ look: { kind, coat, hasHat }, state, hovered, watching, still = false, helpers = 0, scene, dropsIn = false }: Options, createStage = createPetStage) => {
  const hostRef = React.useRef<HTMLSpanElement>(null);
  const [stage, setStage] = React.useState<PetStage | null>(null);
  const lookKey = `${kind}:${coat}:${hasHat}`;
  const arrivingLook = React.useRef(dropsIn ? lookKey : null);
  const shownScene = React.useRef(scene);

  React.useLayoutEffect(() => {
    if (!hostRef.current) return;
    if (arrivingLook.current !== lookKey) arrivingLook.current = null;
    const created = createStage(hostRef.current, { kind, coat, hasHat }, { dropsIn: arrivingLook.current !== null });
    setStage(created);
    return () => created.destroy();
  }, [coat, createStage, hasHat, kind, lookKey]);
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
