import { afterEach, expect, test } from 'bun:test';
import { useUIStore } from './useUIStore';

const originalOptions = useUIStore.persist.getOptions();
const originalState = useUIStore.getState();
afterEach(() => {
  useUIStore.persist.setOptions(originalOptions);
  useUIStore.setState(originalState, true);
});

const rehydrate = async (version: number, openEditsWhileWorking: unknown) => {
  const stored: object = { ...useUIStore.getInitialState(), openEditsWhileWorking };
  useUIStore.persist.setOptions({ storage: {
    getItem: () => ({ version, state: stored }),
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

test('a choice made after the change stays', async () => {
  expect(await rehydrate(37, 'auto')).toBe('auto');
});
