import path from 'node:path';

export const FORK_PROFILE_KEYS: ReadonlySet<string> = new Set([
  'sidebarProjectSwitcher', 'sidebarProjectSessionBatchSize', 'sidebarFlatList', 'openEditsWhileWorking',
  'petsEnabled', 'petSize', 'petPosition', 'petSet', 'mainPetKind', 'mainPetCoat', 'chatScene', 'chatSceneStrength', 'chatSceneDensity',
  'fileEditorProgram', 'sessionTabsForStartedSessions', 'sessionTabPeekEnabled', 'sessionTabsInSidebar',
]);

export const forkProfilePathFor = (preferencesFilePath: string) => path.join(path.dirname(preferencesFilePath), 'preferences.fork.json');

export const forkProfileOf = <Field>(fields: Record<string, Field>) => (
  Object.fromEntries(Object.entries(fields).filter(([key]) => FORK_PROFILE_KEYS.has(key)))
);

export const withForkProfile = <Field>(fields: Record<string, Field>, copy: Record<string, Field>) => (
  { ...forkProfileOf(copy), ...fields }
);

export const reseededWithForkProfile = <Field>(seeded: Record<string, Field>, copy: Record<string, Field>) => (
  { ...seeded, ...forkProfileOf(copy) }
);
