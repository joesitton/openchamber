import React from 'react';

import { loadScene } from '@/components/chat/scenes/loadScene';
import { runScene, type SceneRun } from '@/components/chat/scenes/runScene';
import type { ChatSceneId } from '@/components/chat/scenes/sceneIds';
import { useThemeSystem } from '@/contexts/useThemeSystem';
import { useCurrentSessionActivity } from '@/hooks/useSessionActivity';
import { isAppInBackground, subscribeAppActivity } from '@/lib/appActivity';
import { useUIStore } from '@/stores/useUIStore';
import { onMessageSent } from '@/sync/message-sent';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useRecentlyAttended } from './useRecentlyAttended';

const UNATTENDED_MS = 60_000;
const FADE_IN_MS = 300;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)');
const subscribeReducedMotion = (listener: () => void) => {
  const query = reducedMotion();
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

export const useChatSceneRun = (scene: ChatSceneId, paused: boolean) => {
  const layerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [run, setRun] = React.useState<SceneRun | null>(null);
  const strength = useUIStore((state) => state.chatSceneStrength);
  const density = useUIStore((state) => state.chatSceneDensity);
  const dark = useThemeSystem().currentTheme.metadata.variant === 'dark';
  const still = React.useSyncExternalStore(subscribeReducedMotion, () => reducedMotion().matches);
  const inBackground = React.useSyncExternalStore(subscribeAppActivity, isAppInBackground);
  const attended = useRecentlyAttended(UNATTENDED_MS);
  const { isWorking } = useCurrentSessionActivity();

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const frame = layerRef.current?.parentElement;
    if (!canvas || !frame) return;
    let started: SceneRun | null = null;
    let cancelled = false;
    loadScene(scene).then((createScene) => {
      if (cancelled) return;
      const { chatSceneStrength, chatSceneDensity } = useUIStore.getState();
      started = runScene({ canvas, frame, createScene, dark, still, strength: chatSceneStrength, density: chatSceneDensity });
      if (!still) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_IN_MS, easing: 'ease-out' });
      setRun(started);
    }).catch((error) => {
      console.error('[chat-scenes] failed to start the scene', error);
    });
    return () => {
      cancelled = true;
      started?.stop();
      setRun(null);
    };
  }, [scene, dark, still]);

  React.useEffect(() => { run?.setStrength(strength); }, [run, strength]);
  React.useEffect(() => { run?.setDensity(density); }, [run, density]);
  React.useEffect(() => { run?.setWorking(isWorking); }, [run, isWorking]);
  React.useEffect(() => { run?.setActive(!paused && !inBackground && attended); }, [run, paused, inBackground, attended]);
  React.useEffect(() => {
    if (!run) return;
    return onMessageSent((sessionId) => {
      if (sessionId === useSessionUIStore.getState().currentSessionId) run.react();
    });
  }, [run]);

  return { layerRef, canvasRef };
};
