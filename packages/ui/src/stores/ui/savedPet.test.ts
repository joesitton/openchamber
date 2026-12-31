import { afterEach, expect, test } from 'bun:test';
import { useUIStore } from '@/stores/useUIStore';

const originalOptions = useUIStore.persist.getOptions();
const originalState = useUIStore.getState();
afterEach(() => {
  useUIStore.persist.setOptions(originalOptions);
  useUIStore.setState(originalState, true);
});

const kindAfterLoading = async (mainPetKind: string) => {
  useUIStore.persist.setOptions({ storage: {
    getItem: () => ({ version: originalOptions.version, state: { ...useUIStore.getInitialState(), mainPetKind, petSize: 'large' } }),
    setItem: () => undefined,
    removeItem: () => undefined,
  } });
  await useUIStore.persist.rehydrate();
  expect(useUIStore.getState().petSize).toBe('large');
  return useUIStore.getState().mainPetKind;
};

test('a saved main pet that no longer exists becomes the default one', async () => {
  for (const removed of ['pebble', 'iceCube', 'spark']) {
    expect(await kindAfterLoading(removed)).toBe(useUIStore.getInitialState().mainPetKind);
  }
});

test('a saved main pet that still exists is kept', async () => {
  expect(await kindAfterLoading('frog')).toBe('frog');
});
