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

export const BUDDY_FIELDS = { buddySize: sizeField, buddyPosition: positionField };
