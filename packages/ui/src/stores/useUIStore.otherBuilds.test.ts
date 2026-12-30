import { afterEach, beforeEach, expect, test } from 'bun:test';
import { useUIStore } from './useUIStore';
import type { UIStore } from './ui/types';
import { flushDeferredStorage, getSafeStorage, listStorageKeys } from './utils/safeStorage';

const originalState = useUIStore.getState();
beforeEach(() => {
  useUIStore.setState(useUIStore.getInitialState(), true);
  flushDeferredStorage();
});
afterEach(() => { useUIStore.setState(originalState, true); });

const FORK_ONLY = ['sidebarView', 'contextSurfaceSizesRemembered', 'contextSurfaceSizes', 'lastOpenEditsMode', 'openEditsWhileWorking', 'buddySize', 'fileEditorProgram'] as const;
type ForkOnly = Pick<UIStore, (typeof FORK_ONLY)[number]>;

// An official build rewrites ui-store on its first change: its own version, without the fields it does not list.
const openInOfficialBuild = (version = 36) => {
  flushDeferredStorage();
  const { state } = JSON.parse(getSafeStorage().getItem('ui-store') ?? '{"state":{}}');
  for (const key of FORK_ONLY) delete state[key];
  getSafeStorage().setItem('ui-store', JSON.stringify({ state, version }));
};

const openInFork = async (): Promise<ForkOnly> => {
  flushDeferredStorage();
  const storage = getSafeStorage();
  const onDisk = listStorageKeys(storage).map((key) => [key, storage.getItem(key) ?? ''] as const);
  // A new process starts from the defaults; saving them here would not happen there.
  useUIStore.setState(useUIStore.getInitialState(), true);
  flushDeferredStorage();
  for (const [key, value] of onDisk) storage.setItem(key, value);
  await useUIStore.persist.rehydrate();
  const { sidebarView, contextSurfaceSizesRemembered, contextSurfaceSizes, lastOpenEditsMode, openEditsWhileWorking, buddySize, fileEditorProgram } = useUIStore.getState();
  return { sidebarView, contextSurfaceSizesRemembered, contextSurfaceSizes, lastOpenEditsMode, openEditsWhileWorking, buddySize, fileEditorProgram };
};

const CHOSEN: ForkOnly = {
  sidebarView: 'files', contextSurfaceSizesRemembered: true, contextSurfaceSizes: { width: { git: 500 }, height: {} },
  lastOpenEditsMode: 'always', openEditsWhileWorking: 'auto', buddySize: 'large', fileEditorProgram: 'neovim',
};

for (const version of [35, 36, 37]) {
  test(`fork-only fields return after an official build at store version ${version} opened the same storage`, async () => {
    useUIStore.setState(CHOSEN);
    openInOfficialBuild(version);
    expect(await openInFork()).toEqual(CHOSEN);
  });
}

test('the chat scene returns after an official build opened the same storage', async () => {
  const chosen = { chatScene: 'aurora', chatSceneStrength: 'softer', chatSceneDensity: 'dense' } as const;
  useUIStore.setState(chosen);
  flushDeferredStorage();
  const { state } = JSON.parse(getSafeStorage().getItem('ui-store') ?? '{"state":{}}');
  delete state.chatScene;
  delete state.chatSceneStrength;
  delete state.chatSceneDensity;
  getSafeStorage().setItem('ui-store', JSON.stringify({ state, version: 36 }));
  await openInFork();
  const { chatScene, chatSceneStrength, chatSceneDensity } = useUIStore.getState();
  expect({ chatScene, chatSceneStrength, chatSceneDensity }).toEqual(chosen);
});

test('the last choice returns, not an earlier one', async () => {
  useUIStore.setState({ sidebarView: 'files' });
  flushDeferredStorage();
  useUIStore.setState({ sidebarView: 'sessions' });
  openInOfficialBuild();
  expect((await openInFork()).sidebarView).toBe('sessions');
});

test('a stored choice wins over the copy', async () => {
  useUIStore.setState({ buddySize: 'large' });
  flushDeferredStorage();
  const stored = JSON.parse(getSafeStorage().getItem('ui-store') ?? '{}');
  getSafeStorage().setItem('ui-store', JSON.stringify({ ...stored, state: { ...stored.state, buddySize: 'small' } }));
  expect((await openInFork()).buddySize).toBe('small');
});

test('a live edits mode stored under an official version number is kept', async () => {
  getSafeStorage().setItem('ui-store', JSON.stringify({ state: { openEditsWhileWorking: 'auto' }, version: 36 }));
  expect((await openInFork()).openEditsWhileWorking).toBe('auto');
});
