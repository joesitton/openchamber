import { PET_COATS, PET_SET_CHOICES, PET_SETS, type PetCoat, type PetKind, type PetSet } from '@/components/chat/pets/petState';
import { useUIStore, type PetPosition, type PetSize } from '@/stores/useUIStore';

import { parseBoolean, parseOneOf } from './parsers';
import type { SettingsFieldSpec } from './registry';

const enabledField: SettingsFieldSpec<boolean> = {
  scope: 'profile',
  parse: parseBoolean,
  ui: {
    read: () => useUIStore.getState().petsEnabled,
    write: (petsEnabled) => useUIStore.setState({ petsEnabled }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().petsEnabled,
  },
};

const sizeField: SettingsFieldSpec<PetSize> = {
  scope: 'profile',
  perSurface: true,
  parse: parseOneOf(['small', 'medium', 'large']),
  ui: {
    read: () => useUIStore.getState().petSize,
    write: (petSize) => useUIStore.setState({ petSize }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().petSize,
  },
};

const positionField: SettingsFieldSpec<PetPosition> = {
  scope: 'profile',
  perSurface: true,
  parse: parseOneOf(['automatic', 'composer', 'left']),
  ui: {
    read: () => useUIStore.getState().petPosition,
    write: (petPosition) => useUIStore.setState({ petPosition }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().petPosition,
  },
};

const setField: SettingsFieldSpec<PetSet> = {
  scope: 'profile',
  parse: parseOneOf(PET_SET_CHOICES),
  ui: {
    read: () => useUIStore.getState().petSet,
    write: (petSet) => useUIStore.setState({ petSet }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().petSet,
  },
};

const mainKindField: SettingsFieldSpec<PetKind> = {
  scope: 'profile',
  parse: parseOneOf([...PET_SETS.animals, ...PET_SETS.plants, ...PET_SETS.elementals]),
  ui: {
    read: () => useUIStore.getState().mainPetKind,
    write: (mainPetKind) => useUIStore.setState({ mainPetKind }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().mainPetKind,
  },
};

const mainCoatField: SettingsFieldSpec<PetCoat> = {
  scope: 'profile',
  parse: parseOneOf(PET_COATS),
  ui: {
    read: () => useUIStore.getState().mainPetCoat,
    write: (mainPetCoat) => useUIStore.setState({ mainPetCoat }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().mainPetCoat,
  },
};

export const PET_FIELDS = { petsEnabled: enabledField, petSize: sizeField, petPosition: positionField, petSet: setField, mainPetKind: mainKindField, mainPetCoat: mainCoatField };
