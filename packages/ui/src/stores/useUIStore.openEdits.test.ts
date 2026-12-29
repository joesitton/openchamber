import { afterEach, expect, test } from 'bun:test';
import { useUIStore, type OpenEditsMode } from './useUIStore';

const originalOptions = useUIStore.persist.getOptions();
const originalState = useUIStore.getState();
afterEach(() => {
  useUIStore.persist.setOptions(originalOptions);
  useUIStore.setState(originalState, true);
});

type StoredOpenEdits = OpenEditsMode | boolean | undefined;

const rehydrate = async (version: number, openEditsWhileWorking: StoredOpenEdits) => {
  useUIStore.persist.setOptions({ storage: {
    getItem: () => ({ version, state: { ...useUIStore.getInitialState(), openEditsWhileWorking } }),
    setItem: () => undefined,
    removeItem: () => undefined,
  } });
  await useUIStore.persist.rehydrate();
  return useUIStore.getState().openEditsWhileWorking;
};

test('live edits are off until chosen', () => {
  expect(useUIStore.getInitialState().openEditsWhileWorking).toBe('off');
});

test('the old switch becomes Always when it was on and Off when it was off', async () => {
  expect(await rehydrate(36, true)).toBe('always');
  expect(await rehydrate(36, false)).toBe('off');
  expect(await rehydrate(35, undefined)).toBe('off');
});

test('switching off remembers the mode to go back to', () => {
  const { setOpenEditsWhileWorking } = useUIStore.getState();
  setOpenEditsWhileWorking('always');
  setOpenEditsWhileWorking('off');
  expect(useUIStore.getState().lastOpenEditsMode).toBe('always');
  setOpenEditsWhileWorking('off');
  expect(useUIStore.getState().lastOpenEditsMode).toBe('always');
  setOpenEditsWhileWorking('auto');
  setOpenEditsWhileWorking('off');
  expect(useUIStore.getState().lastOpenEditsMode).toBe('auto');
});

test('a choice made after the change stays', async () => {
  expect(await rehydrate(37, 'auto')).toBe('auto');
});
