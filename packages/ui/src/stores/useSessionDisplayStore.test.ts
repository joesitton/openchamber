import { createJSONStorage } from 'zustand/middleware';
import { afterAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'window');
const testWindow = new Window();
Object.defineProperty(globalThis, 'window', { configurable: true, value: testWindow });
const { animatesByDefault, migrateSessionDisplayState, useSessionDisplayStore } = await import('./useSessionDisplayStore');
afterAll(() => {
  testWindow.close();
  if (previousStorage) Object.defineProperty(globalThis, 'window', previousStorage);
  else Reflect.deleteProperty(globalThis, 'window');
});

describe('useSessionDisplayStore worktree sorting', () => {
  test('v11 drops the worktree sort, which worktrees no longer have', () => {
    expect(migrateSessionDisplayState({ worktreeSortOrder: 'a-z' }, 10)).not.toHaveProperty('worktreeSortOrder');
  });
});

describe('useSessionDisplayStore detailed rows', () => {
  test('v12 keeps two lines for a phone that was on List', () => {
    expect(migrateSessionDisplayState({ sidebarViewMode: 'timeline', detailedZoneRows: false }, 11, 'mobile').detailedZoneRows).toBe(true);
  });

  test('v12 keeps a phone on Tree and every computer as they were', () => {
    expect(migrateSessionDisplayState({ sidebarViewMode: 'projects', detailedZoneRows: false }, 11, 'mobile').detailedZoneRows).toBe(false);
    expect(migrateSessionDisplayState({ sidebarViewMode: 'timeline', detailedZoneRows: false }, 11, 'desktop').detailedZoneRows).toBe(false);
  });
});

describe('useSessionDisplayStore project sorting', () => {
  test('defaults to manual ordering', () => {
    expect(useSessionDisplayStore.getState().projectSortOrder).toBe('manual');
  });

  test('migrates the v2 recent default to manual', () => {
    const migrated = migrateSessionDisplayState({ projectSortOrder: 'recent' }, 2);

    expect(migrated.projectSortOrder).toBe('manual');
  });

  for (const projectSortOrder of ['manual', 'a-z', 'z-a', 'date-added'] as const) {
    test(`preserves the v2 ${projectSortOrder} sort order`, () => {
      const migrated = migrateSessionDisplayState({ projectSortOrder }, 2);

      expect(migrated.projectSortOrder).toBe(projectSortOrder);
    });
  }

  test('v3→v4 drops the removed displayMode key and keeps the rest', () => {
    const migrated = migrateSessionDisplayState(
      { displayMode: 'default', projectSortOrder: 'a-z', showArchivedSessions: true },
      3,
    );

    expect('displayMode' in migrated).toBe(false);
    expect(migrated.projectSortOrder).toBe('a-z');
    expect(migrated.showArchivedSessions).toBe(true);
  });
});

describe('useSessionDisplayStore project display', () => {
  test('defaults to showing all projects without a selected single project', () => {
    expect(useSessionDisplayStore.getState().projectDisplayMode).toBe('all');
    expect(useSessionDisplayStore.getState().singleProjectId).toBeNull();
  });

  test('stores the single-project mode independently from the view mode', () => {
    useSessionDisplayStore.getState().setProjectDisplayMode('single');
    useSessionDisplayStore.getState().setSingleProjectId('project-alpha');
    useSessionDisplayStore.getState().setSidebarViewMode('projects');

    expect(useSessionDisplayStore.getState().projectDisplayMode).toBe('single');
    expect(useSessionDisplayStore.getState().singleProjectId).toBe('project-alpha');
    expect(useSessionDisplayStore.getState().sidebarViewMode).toBe('projects');

    useSessionDisplayStore.setState({
      projectDisplayMode: 'all',
      singleProjectId: null,
      sidebarViewMode: 'timeline',
    });
  });
});

describe('useSessionDisplayStore view mode', () => {
  test('starts new installs on the timeline view', () => {
    expect(useSessionDisplayStore.getState().sidebarViewMode).toBe('timeline');
  });

  test('v9→v10 drops the removed Recent toggle and keeps the rest', () => {
    const migrated = migrateSessionDisplayState({ showRecentSection: true, projectSortOrder: 'a-z' }, 9);

    expect('showRecentSection' in migrated).toBe(false);
    expect(migrated.projectSortOrder).toBe('a-z');
  });

  test('v5→v6 drops the removed grouping key and keeps the rest', () => {
    const migrated = migrateSessionDisplayState(
      { sessionGroupingMode: 'flat', projectSortOrder: 'a-z' },
      5,
    );

    expect('sessionGroupingMode' in migrated).toBe(false);
    expect(migrated.projectSortOrder).toBe('a-z');
  });
});


describe('useSessionDisplayStore animated activity', () => {
  const withStorage = async (saved: { version: number; state: { animatedActivityIndicators?: boolean } }, run: (reload: () => Promise<boolean>, save: (value: string) => void, read: () => string) => Promise<void>) => {
    const initialState = useSessionDisplayStore.getState();
    const originalStorage = useSessionDisplayStore.persist.getOptions().storage;
    let stored = JSON.stringify(saved);
    const storage = createJSONStorage<Partial<ReturnType<typeof useSessionDisplayStore.getState>>>(() => ({
      getItem: () => stored,
      setItem: (_name, value) => { stored = value; },
      removeItem: () => { stored = ''; },
    }));
    useSessionDisplayStore.persist.setOptions({ storage });
    const reload = async () => {
      const kept = stored;
      useSessionDisplayStore.setState(initialState, true);
      stored = kept;
      await useSessionDisplayStore.persist.rehydrate();
      return useSessionDisplayStore.getState().animatedActivityIndicators;
    };
    try {
      await run(reload, (value) => { stored = value; }, () => stored);
    } finally {
      useSessionDisplayStore.persist.setOptions({ storage: originalStorage });
      useSessionDisplayStore.setState(initialState, true);
    }
  };

  test('is on for a new install', () => {
    expect(useSessionDisplayStore.getInitialState().animatedActivityIndicators).toBe(true);
  });

  test('starts off where the system asks for less motion', () => {
    const { matchMedia } = globalThis;
    const asks = (matches: boolean) => () => Object.assign(new EventTarget(), { matches, media: '', onchange: null, addListener: () => {}, removeListener: () => {} });
    try {
      globalThis.matchMedia = asks(true);
      expect(animatesByDefault()).toBe(false);
      globalThis.matchMedia = asks(false);
      expect(animatesByDefault()).toBe(true);
    } finally {
      globalThis.matchMedia = matchMedia;
    }
  });

  test('the off every device saved while off was the default turns on once, and a later off stays', async () => {
    await withStorage({ version: 12, state: { animatedActivityIndicators: false } }, async (reload) => {
      expect(await reload()).toBe(true);
      useSessionDisplayStore.getState().setAnimatedActivityIndicators(false);
      expect(await reload()).toBe(false);
    });
  });

  test('a later off stays after an official build saved the same storage', async () => {
    await withStorage({ version: 12, state: {} }, async (reload, save, read) => {
      await reload();
      useSessionDisplayStore.getState().setAnimatedActivityIndicators(false);
      save(JSON.stringify({ ...JSON.parse(read()), version: 13 }));
      expect(await reload()).toBe(false);
    });
  });

  test('hydrates existing v8 data with motion on and retains saved choices', async () => {
    const initialState = useSessionDisplayStore.getState();
    const originalStorage = useSessionDisplayStore.persist.getOptions().storage;
    let stored = JSON.stringify({ version: 8, state: { sidebarViewMode: 'timeline', showRecentSection: false } });
    const storage = createJSONStorage<Partial<ReturnType<typeof useSessionDisplayStore.getState>>>(() => ({
      getItem: () => stored,
      setItem: (_name, value) => { stored = value; },
      removeItem: () => { stored = ''; },
    }));
    useSessionDisplayStore.persist.setOptions({ storage });
    try {
      await useSessionDisplayStore.persist.rehydrate();
      expect(useSessionDisplayStore.getState().animatedActivityIndicators).toBe(true);
      expect(useSessionDisplayStore.getState().sidebarViewMode).toBe('timeline');
      expect(useSessionDisplayStore.persist.getOptions().version).toBe(12);
      useSessionDisplayStore.getState().setAnimatedActivityIndicators(true);
      const enabledSnapshot = stored;
      useSessionDisplayStore.setState({ animatedActivityIndicators: false });
      stored = enabledSnapshot;
      await useSessionDisplayStore.persist.rehydrate();
      expect(useSessionDisplayStore.getState().animatedActivityIndicators).toBe(true);
      expect('showRecentSection' in useSessionDisplayStore.getState()).toBe(false);
    } finally {
      useSessionDisplayStore.persist.setOptions({ storage: originalStorage });
      useSessionDisplayStore.setState(initialState);
    }
  });
});

describe('useSessionDisplayStore cached sections', () => {
  test('sections cached by an older build are read through the stored rules', async () => {
    const initialState = useSessionDisplayStore.getState();
    const originalStorage = useSessionDisplayStore.persist.getOptions().storage;
    const older = { kind: 'custom', id: 's1', name: 'Old', grouping: 'time', filter: { states: ['running'] }, claims: false, hideWhenEmpty: true };
    const stored = JSON.stringify({ version: 12, state: { sections: [older] } });
    const storage = createJSONStorage<Partial<ReturnType<typeof useSessionDisplayStore.getState>>>(() => ({
      getItem: () => stored,
      setItem: () => undefined,
      removeItem: () => undefined,
    }));
    useSessionDisplayStore.persist.setOptions({ storage });
    try {
      await useSessionDisplayStore.persist.rehydrate();
      const section = useSessionDisplayStore.getState().sections.find((entry) => entry.id === 's1');
      expect(section?.kind === 'custom' ? section.filter.text : null).toEqual([]);
      expect(useSessionDisplayStore.getState().sections.some((entry) => entry.id === 'projects')).toBe(true);
    } finally {
      useSessionDisplayStore.persist.setOptions({ storage: originalStorage });
      useSessionDisplayStore.setState(initialState);
    }
  });
});

test('a reload restores hidden machines synchronously from local storage', async () => {
  const initialState = useSessionDisplayStore.getState();
  const originalStorage = useSessionDisplayStore.persist.getOptions().storage;
  let stored: string | null = null;
  const storage = createJSONStorage<Partial<typeof initialState>>(() => ({
    getItem: () => stored,
    setItem: (_name, value) => { stored = value; },
    removeItem: () => { stored = null; },
  }));
  useSessionDisplayStore.persist.setOptions({ storage });
  try {
    expect(useSessionDisplayStore.getInitialState().showOtherMachines).toBe(true);
    useSessionDisplayStore.getState().setShowOtherMachines(false);
    const saved = stored;
    useSessionDisplayStore.setState(useSessionDisplayStore.getInitialState());
    stored = saved;
    const hydration = useSessionDisplayStore.persist.rehydrate();
    expect(useSessionDisplayStore.getState().showOtherMachines).toBe(false);
    await hydration;
  } finally {
    useSessionDisplayStore.persist.setOptions({ storage: originalStorage });
    useSessionDisplayStore.setState(initialState);
  }
});
