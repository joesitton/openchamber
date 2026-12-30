import React from 'react';

import { loadScene } from '@/components/chat/scenes/loadScene';
import type { SceneStage } from '@/components/chat/scenes/scene';
import type { ChatSceneId } from '@/components/chat/scenes/sceneIds';

const PICTURE_ZOOM = 0.4;
const PICTURE_STEPS = 70;

export const useScenePicture = (scene: ChatSceneId, dark: boolean) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    loadScene(scene).then((createScene) => {
      const canvas = canvasRef.current;
      const context = canvas?.getContext('2d');
      if (cancelled || !canvas || !context) return;
      const width = canvas.width / PICTURE_ZOOM;
      const stage: SceneStage = {
        width, height: canvas.height / PICTURE_ZOOM, dark, liveliness: 1, density: 1, pointer: null,
        lane: { start: 0, end: width }, ledge: null,
      };
      const picture = createScene(stage);
      for (let i = 0; i < PICTURE_STEPS; i++) picture.step(0.05);
      context.setTransform(PICTURE_ZOOM, 0, 0, PICTURE_ZOOM, 0, 0);
      context.globalAlpha = 1;
      context.clearRect(0, 0, stage.width, stage.height);
      picture.draw(context);
    }).catch((error) => {
      console.error('[chat-scenes] failed to draw a scene picture', error);
    });
    return () => { cancelled = true; };
  }, [scene, dark]);
  return canvasRef;
};
