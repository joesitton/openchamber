import { importWithChunkRecovery } from '@/lib/chunkLoadRecovery';
import type { SceneFactory } from './scene';
import type { ChatSceneId } from './sceneIds';

type SceneModule = { createScene: SceneFactory };

const LOADERS = {
  snow: () => import('./snow'),
  rain: () => import('./rain'),
  gravity: () => import('./gravity'),
  galaxy: () => import('./galaxy'),
  aurora: () => import('./aurora'),
  constellations: () => import('./constellations'),
  fireflies: () => import('./fireflies'),
  leaves: () => import('./leaves'),
} satisfies Record<ChatSceneId, () => Promise<SceneModule>>;

export const loadScene = async (id: ChatSceneId): Promise<SceneFactory> => (
  (await importWithChunkRecovery<SceneModule>(LOADERS[id])).createScene
);
