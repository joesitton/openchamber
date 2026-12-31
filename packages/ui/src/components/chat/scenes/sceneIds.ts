export const CHAT_SCENE_IDS = ['snow', 'rain', 'gravity', 'galaxy', 'aurora', 'constellations', 'fireflies', 'leaves'] as const;
export type ChatSceneId = (typeof CHAT_SCENE_IDS)[number];

export const CHAT_SCENES = ['off', ...CHAT_SCENE_IDS] as const;
export type ChatScene = (typeof CHAT_SCENES)[number];

export const CHAT_SCENE_STRENGTHS = ['softer', 'soft', 'normal'] as const;
export type ChatSceneStrength = (typeof CHAT_SCENE_STRENGTHS)[number];

export const CHAT_SCENE_DENSITIES = ['sparse', 'normal', 'dense'] as const;
export type ChatSceneDensity = (typeof CHAT_SCENE_DENSITIES)[number];

export const DENSITY_SHARE = { sparse: 0.5, normal: 1, dense: 1.8 } satisfies Record<ChatSceneDensity, number>;

export const hasDensity = (scene: ChatScene): boolean => scene !== 'off' && scene !== 'aurora';
