import { BUDDY_COATS, BUDDY_KINDS, type BuddyCoat, type BuddyKind } from '@/components/chat/buddies/buddyState';
import { useUIStore, type BuddyPosition, type BuddySize } from '@/stores/useUIStore';

import { parseOneOf } from './parsers';
import type { SettingsFieldSpec } from './registry';

const sizeField: SettingsFieldSpec<BuddySize> = {
  scope: 'profile',
  perSurface: true,
  parse: parseOneOf(['small', 'medium', 'large']),
  ui: {
    read: () => useUIStore.getState().buddySize,
    write: (buddySize) => useUIStore.setState({ buddySize }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().buddySize,
  },
};

const positionField: SettingsFieldSpec<BuddyPosition> = {
  scope: 'profile',
  perSurface: true,
  parse: parseOneOf(['automatic', 'composer', 'left']),
  ui: {
    read: () => useUIStore.getState().buddyPosition,
    write: (buddyPosition) => useUIStore.setState({ buddyPosition }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().buddyPosition,
  },
};

const mainKindField: SettingsFieldSpec<BuddyKind> = {
  scope: 'profile',
  parse: parseOneOf(BUDDY_KINDS),
  ui: {
    read: () => useUIStore.getState().mainBuddyKind,
    write: (mainBuddyKind) => useUIStore.setState({ mainBuddyKind }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().mainBuddyKind,
  },
};

const mainCoatField: SettingsFieldSpec<BuddyCoat> = {
  scope: 'profile',
  parse: parseOneOf(BUDDY_COATS),
  ui: {
    read: () => useUIStore.getState().mainBuddyCoat,
    write: (mainBuddyCoat) => useUIStore.setState({ mainBuddyCoat }),
    autoSave: true,
    initial: () => useUIStore.getInitialState().mainBuddyCoat,
  },
};

export const BUDDY_FIELDS = { buddySize: sizeField, buddyPosition: positionField, mainBuddyKind: mainKindField, mainBuddyCoat: mainCoatField };
