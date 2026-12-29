import React from 'react';

import { BUDDY_KINDS, type DressedLook } from '@/components/chat/buddies/buddyState';
import { createBuddyStage, type BuddyStage, type StagedState } from '@/components/chat/buddies/drawing/stage';

type Options = { look: DressedLook; state: StagedState; hovered: boolean; watching: boolean; still?: boolean; helpers?: number; scene?: string };

export const useBuddyStage = ({ look: { kind, coat, hasHat }, state, hovered, watching, still = false, helpers = 0, scene }: Options) => {
  const hostRef = React.useRef<HTMLSpanElement>(null);
  const [stage, setStage] = React.useState<BuddyStage | null>(null);
  const shownScene = React.useRef(scene);

  React.useLayoutEffect(() => {
    if (!hostRef.current) return;
    const rhythm = BUDDY_KINDS.indexOf(kind) + coat * BUDDY_KINDS.length;
    const created = createBuddyStage(hostRef.current, { kind, coat, hasHat }, rhythm);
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
