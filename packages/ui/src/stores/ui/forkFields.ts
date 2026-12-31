import { z } from 'zod';
import { PET_KINDS } from '@/components/chat/pets/petState';
import { getDeferredSafeStorage, type DeferredPersistStorage } from '../utils/safeStorage';
import { normalizeFileEditorProgram } from './preferences';
import type { OpenEditsMode, UIStore } from './types';

const FORK_COPY_KEY = 'openchamber.fork.ui-store';

const FORK_UI_FIELDS = [
  'sidebarView', 'contextSurfaceSizesRemembered', 'contextSurfaceSizes', 'lastOpenEditsMode', 'openEditsWhileWorking',
  'petsEnabled', 'petSize', 'petPosition', 'petSet', 'mainPetKind', 'mainPetCoat', 'chatScene', 'chatSceneStrength', 'chatSceneDensity', 'fileEditorProgram',
  'sessionTabsForStartedSessions', 'sessionTabPeekEnabled', 'sessionTabsInSidebar',
] as const satisfies readonly (keyof UIStore)[];

const fieldsSchema = z.looseObject({}).catch({});
type StoredFields = z.infer<typeof fieldsSchema>;

const readForkCopy = () => {
  try {
    return fieldsSchema.parse(JSON.parse(getDeferredSafeStorage().getItem(FORK_COPY_KEY) ?? '{}'));
  } catch {
    return fieldsSchema.parse({});
  }
};

const openEditsModeSchema = z.union([
  z.enum(['off', 'auto', 'always']),
  z.boolean().transform((on): OpenEditsMode => (on ? 'always' : 'off')),
]).catch('off');

export const mergeWithForkFields = (persisted: unknown, current: UIStore): UIStore => {
  if (!persisted) return current;
  const stored = { ...fieldsSchema.parse(persisted) };
  const copy = readForkCopy();
  for (const field of FORK_UI_FIELDS) {
    if (stored[field] === undefined) stored[field] = copy[field];
    if (stored[field] === undefined) delete stored[field];
  }
  if ('openEditsWhileWorking' in stored) stored.openEditsWhileWorking = openEditsModeSchema.parse(stored.openEditsWhileWorking);
  if ('fileEditorProgram' in stored) stored.fileEditorProgram = normalizeFileEditorProgram(stored.fileEditorProgram);
  if (!PET_KINDS.some((kind) => kind === stored.mainPetKind)) delete stored.mainPetKind;
  return { ...current, ...stored };
};

export const copyingForkFields = <S>(storage: DeferredPersistStorage<S> | undefined): DeferredPersistStorage<S> | undefined => {
  if (!storage) return storage;
  let copied: StoredFields | null = null;
  return {
    ...storage,
    setItem: (name, value) => {
      const state = fieldsSchema.parse(value.state);
      const last = copied;
      if (!last || FORK_UI_FIELDS.some((field) => !Object.is(state[field], last[field]))) {
        copied = Object.fromEntries(FORK_UI_FIELDS.map((field) => [field, state[field]]));
        getDeferredSafeStorage().setItem(FORK_COPY_KEY, JSON.stringify(copied));
      }
      return storage.setItem(name, value);
    },
  };
};
