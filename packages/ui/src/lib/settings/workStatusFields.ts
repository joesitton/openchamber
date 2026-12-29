import { z } from 'zod';

import { sanitizeWorkStatusHiddenSections, sanitizeWorkStatusSectionOrder } from '@/components/chat/work-status/sections';
import { useUIStore } from '@/stores/useUIStore';

import { fromSchema, mapParser, parseBoolean, parseStringList, type SettingsParser } from './parsers';
import type { SettingsFieldSpec } from './registry';

type UIStoreState = ReturnType<typeof useUIStore.getState>;
type UiBinding<T> = NonNullable<SettingsFieldSpec<T>['ui']>;

const parseHiddenSections: SettingsParser<string[]> = mapParser(fromSchema(z.array(z.unknown())), (value) => sanitizeWorkStatusHiddenSections(value));

const uiStore = <K extends keyof UIStoreState>(key: K, write: UiBinding<UIStoreState[K]>['write']): UiBinding<UIStoreState[K]> => ({
  read: () => useUIStore.getState()[key],
  write,
  autoSave: true,
  initial: () => useUIStore.getInitialState()[key],
});

export const createWorkStatusFields = (field: <T>(spec: SettingsFieldSpec<T>) => SettingsFieldSpec<T>) => ({
  workStatusSectionOrder: field({
    scope: 'profile',
    parse: mapParser(parseStringList, sanitizeWorkStatusSectionOrder),
    ui: uiStore('workStatusSectionOrder', (value, snapshot) => {
      const explicit = snapshot.workStatusSectionOrderExplicit === true;
      useUIStore.setState({
        workStatusSectionOrder: sanitizeWorkStatusSectionOrder(value, explicit),
        workStatusSectionOrderExplicit: explicit,
      });
    }),
  }),
  workStatusSectionOrderExplicit: field({
    scope: 'profile',
    parse: parseBoolean,
    ui: uiStore('workStatusSectionOrderExplicit', (value) => useUIStore.setState({ workStatusSectionOrderExplicit: value })),
  }),
  workStatusPanelEnabled: field({ scope: 'profile', parse: parseBoolean, ui: uiStore('workStatusPanelEnabled', (v) => useUIStore.getState().setWorkStatusPanelEnabled(v)) }),
  workStatusHiddenSections: field({
    scope: 'profile',
    parse: parseHiddenSections,
    ui: {
      read: () => useUIStore.getState().workStatusHiddenSections,
      write: (value, snapshot) => {
        const explicit = snapshot.workStatusHiddenSectionsExplicit === true;
        useUIStore.setState({
          workStatusHiddenSections: sanitizeWorkStatusHiddenSections(value, explicit),
          workStatusHiddenSectionsExplicit: explicit,
        });
      },
      autoSave: true,
    },
  }),
  workStatusHiddenSectionsExplicit: field({
    scope: 'profile',
    parse: parseBoolean,
    ui: uiStore('workStatusHiddenSectionsExplicit', () => undefined),
  }),
});
