import { CHAT_SCENES, CHAT_SCENE_DENSITIES, CHAT_SCENE_STRENGTHS, type ChatScene, type ChatSceneDensity, type ChatSceneStrength } from '@/components/chat/scenes/sceneIds';
import { useUIStore } from '@/stores/useUIStore';

import { parseOneOf } from './parsers';
import type { SettingsFieldSpec } from './registry';

const sceneField: SettingsFieldSpec<ChatScene> = {
  scope: 'profile',
  surfaces: ['web', 'desktop'],
  parse: parseOneOf(CHAT_SCENES),
  ui: {
    read: () => useUIStore.getState().chatScene,
    write: (chatScene) => useUIStore.setState({ chatScene }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().chatScene,
  },
};

const strengthField: SettingsFieldSpec<ChatSceneStrength> = {
  scope: 'profile',
  surfaces: ['web', 'desktop'],
  parse: parseOneOf(CHAT_SCENE_STRENGTHS),
  ui: {
    read: () => useUIStore.getState().chatSceneStrength,
    write: (chatSceneStrength) => useUIStore.setState({ chatSceneStrength }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().chatSceneStrength,
  },
};

const densityField: SettingsFieldSpec<ChatSceneDensity> = {
  scope: 'profile',
  surfaces: ['web', 'desktop'],
  parse: parseOneOf(CHAT_SCENE_DENSITIES),
  ui: {
    read: () => useUIStore.getState().chatSceneDensity,
    write: (chatSceneDensity) => useUIStore.setState({ chatSceneDensity }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().chatSceneDensity,
  },
};

export const CHAT_SCENE_FIELDS = { chatScene: sceneField, chatSceneStrength: strengthField, chatSceneDensity: densityField };
