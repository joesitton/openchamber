import React from 'react';

import { PET_KINDS, type DressedLook } from '@/components/chat/pets/petState';
import { createPetStage, type PetStage, type StagedState } from '@/components/chat/pets/drawing/stage';

type Options = { look: DressedLook; state: StagedState; hovered: boolean; watching: boolean; still?: boolean; helpers?: number; scene?: string };

export const usePetStage = ({ look: { kind, coat, hasHat }, state, hovered, watching, still = false, helpers = 0, scene }: Options) => {
  const hostRef = React.useRef<HTMLSpanElement>(null);
  const [stage, setStage] = React.useState<PetStage | null>(null);
  const shownScene = React.useRef(scene);

  React.useLayoutEffect(() => {
    if (!hostRef.current) return;
    const rhythm = PET_KINDS.indexOf(kind) + coat * PET_KINDS.length;
    const created = createPetStage(hostRef.current, { kind, coat, hasHat }, rhythm);
    setStage(created);
    return () => created.destroy();
  }, [coat, hasHat, kind]);
  React.useLayoutEffect(() => stage?.still(still), [stage, still]);
  React.useLayoutEffect(() => stage?.helpers(helpers), [helpers, stage]);
  React.useLayoutEffect(() => {
    stage?.show(state, shownScene.current !== scene);
    shownScene.current = scene;
  }, [scene, stage, state]);
  React.useLayoutEffect(() => stage?.hover(hovered), [hovered, stage]);
  React.useLayoutEffect(() => stage?.watch(watching), [stage, watching]);

  const push = React.useCallback((movedBy: number) => stage?.push(movedBy), [stage]);
  return { hostRef, push };
};
