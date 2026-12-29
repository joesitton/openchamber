import { afterEach, describe, expect, test } from 'bun:test';
import { revealMachineCheckout } from '@/hooks/useMachineCheckoutNavigation';
import { isSplitByComputer, resolveProjectSortOrder, resolveSidebarGrouping, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { clearSidebarFocus, focusSidebarSection, useSidebarSectionsUiStore } from '../sections/sectionActions';
import type { Session } from '@/lib/opencode/model';
import {
  ACTIVE_NEEDS_SECTION_ID, ACTIVE_RECENT_SECTION_ID, ACTIVE_RUNNING_SECTION_ID, activeFocusSections, CHATS_PLACE, EMPTY_SIDEBAR_SECTION_FILTER, matchesSidebarSectionFilter,
  type CustomSidebarSection, type SidebarWorkFacts,
} from '@/lib/sidebarSections';
import { resolveVisibleSidebarSections } from '../sections/sectionMembership';
import { EMPTY_SIDEBAR_LIVE_FACTS } from '../sections/workFacts';
import { activityIcon, captionIcon } from '../sessionSidebarActivityLabels';
import { arrangeForSwitcher, foldQuietProjects, type SessionSidebarBlock } from '../sessionSidebarBlocks';
import { nextWaitingSession, projectLetters, projectTileColors, resolveSwitcherStatus, splitSwitcherRow } from './projectSwitcherState';

const DAY = 24 * 60 * 60 * 1000;
const NOW = 100 * DAY;

const session = (id: string, overrides: Partial<Session> = {}): Session => ({
  id, title: id, projectID: 'p', directory: '/repo', cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: 1, updated: NOW },
  ...overrides,
});

const custom = (id: string, overrides: Partial<CustomSidebarSection> = {}): CustomSidebarSection => ({
  kind: 'custom', id, name: id, grouping: 'time', filter: EMPTY_SIDEBAR_SECTION_FILTER, claims: false, hideWhenEmpty: true, ...overrides,
});

describe('what each switcher view lists', () => {
  const sections = [
    { kind: 'builtin', id: 'chats' } as const,
    { kind: 'builtin', id: 'pinned' } as const,
    custom('recent', { filter: { ...EMPTY_SIDEBAR_SECTION_FILTER, activity: 'today' } }),
    custom('release', { filter: { ...EMPTY_SIDEBAR_SECTION_FILTER, pins: ['release'] } }),
    custom('clients', { grouping: 'project', claims: true }),
    { kind: 'builtin', id: 'work' } as const,
    { kind: 'builtin', id: 'projects' } as const,
  ];
  const visible = (panel?: 'projects' | 'pinned' | 'chats', focus: readonly CustomSidebarSection[] | null = null) => resolveVisibleSidebarSections({
    focus, sections, hiddenSections: [], draft: null, draftIsNew: false, show: { chats: true, pinned: true, work: true },
    keepWorkInPlace: true, keepPinnedInPlace: false, customSections: true, pages: false, panel,
  }).map((entry) => (entry.kind === 'custom' ? `${entry.section.id}:${entry.section.claims}` : 'claims' in entry ? `${entry.kind}:${entry.claims}` : entry.kind));

  test('projects, pins and chats list apart, and no pin leaves its project', () => {
    expect(visible('projects')).toEqual(['clients:true', 'projects']);
    expect(visible('pinned')).toEqual(['pinned:false', 'release:false']);
    expect(visible('chats')).toEqual(['chats']);
    expect(visible()).toEqual(['chats', 'pinned:true', 'recent:false', 'release:false', 'clients:true', 'work:false', 'projects']);
  });

  test('Active lists each session once: a question over running over ran in the last 4 hours', () => {
    const active = activeFocusSections({ needs: 'Needs you', running: 'Running', recent: 'Recent' });
    expect(visible('projects', active)).toEqual([`${ACTIVE_NEEDS_SECTION_ID}:false`, `${ACTIVE_RUNNING_SECTION_ID}:false`, `${ACTIVE_RECENT_SECTION_ID}:false`]);
    const live = new Map<string, Partial<SidebarWorkFacts>>([
      ['asking', { running: true, needsAnswer: true }], ['waiting', { waitingOnYou: true }], ['busy', { running: true }],
      ['fresh', {}], ['stale', { lastRanAt: NOW - 5 * 60 * 60 * 1000 }],
    ]);
    const facts = (id: string): SidebarWorkFacts => ({
      running: false, needsAnswer: false, waitingOnYou: false, unread: false, failed: false, looksDone: false, inWork: false, done: false,
      pins: [], kind: 'session', hasPr: false, hasIssue: false, hasTrackerItem: false, hasPlan: false, planKnown: true,
      inWorktree: false, lead: false, scheduled: false, hasGoal: false,
      projectId: 'p', folderId: null, texts: [], lastActivityAt: NOW, lastRanAt: NOW, ...live.get(id),
    });
    const listed = active.map((section) => [...live.keys()].filter((id) => matchesSidebarSectionFilter(section.filter, facts(id), NOW)));
    expect(listed).toEqual([['asking', 'waiting'], ['busy'], ['fresh']]);
  });

  test('Needs you and Running stay in Active when empty, so what is below keeps its place', () => {
    const active = activeFocusSections({ needs: 'Needs you', running: 'Running', recent: 'Recent' });
    expect(active.filter((section) => !section.hideWhenEmpty).map((section) => section.name)).toEqual(['Needs you', 'Running']);
  });
});

describe('resolveSwitcherStatus', () => {
  const resolve = (live: Partial<typeof EMPTY_SIDEBAR_LIVE_FACTS>, use: { sessionsLoaded?: boolean; openProjectId?: string } = {}) => resolveSwitcherStatus({
    sessionsLoaded: use.sessionsLoaded ?? true,
    openProjectId: use.openProjectId ?? null,
    sessions: [session('a'), session('a-child', { parentID: 'a' }), session('b'), session('c'), session('old', { time: { created: 1, updated: NOW - 8 * DAY } }), session('chat')],
    nestedSessionIds: new Set(['a-child']),
    rootOf: new Map([['a', 'a'], ['a-child', 'a'], ['b', 'b'], ['c', 'c']]),
    live: { ...EMPTY_SIDEBAR_LIVE_FACTS, ...live },
    projectOf: (id) => new Map([['a', 'one'], ['b', 'one'], ['c', 'two'], ['old', 'three']]).get(id) ?? null,
    isChat: ({ id }) => id === 'chat',
    isPinned: ({ id }) => id === 'b' || id === 'c',
    projects: [{ id: 'one' }, { id: 'two' }, { id: 'three' }, { id: 'new', addedAt: NOW - DAY }, { id: 'never' }],
    sessionsByProject: new Map([
      ['one', [session('a')]], ['two', [session('c')]], ['three', [session('old', { time: { created: 1, updated: NOW - 8 * DAY } })]],
    ]),
    now: NOW,
  });

  test('a question from a subagent marks its top session and wins over running', () => {
    const status = resolve({ activeIds: new Set(['a', 'a-child', 'b', 'c']), blockingIds: new Set(['a-child']) });
    expect(status.needs).toEqual(['a']);
    expect([null, 'one', 'two'].map((place) => status.places.get(place)?.running)).toEqual([3, 2, 1]);
    expect(status.marks.get('one')).toBe('needs');
    expect(status.marks.get('two')).toBe('running');
    expect([...status.liveRootIds]).toEqual(['a', 'b', 'c']);
  });

  test('a waiting chat counts though it has no project', () => {
    const status = resolve({ blockingIds: new Set(['chat']) });
    expect(status.needs).toEqual(['chat']);
    expect([...status.marks]).toEqual([[CHATS_PLACE, 'needs']]);
    expect(status.places.get(CHATS_PLACE)).toEqual({ needs: 1, running: 0, pinned: null });
  });

  test('Pinned shows the strongest state among the pins of the place', () => {
    const status = resolve({ blockingIds: new Set(['a']), activeIds: new Set(['b']), unreadIds: new Set(['c']) });
    expect([null, 'one', 'two'].map((place) => status.places.get(place)?.pinned)).toEqual(['running', 'running', 'unread']);
  });

  test('a project is quiet after a week, unless it is new or something in it is live', () => {
    expect([...resolve({}).quietProjectIds]).toEqual(['three', 'never']);
    expect([...resolve({ unreadIds: new Set(['old']) }).quietProjectIds]).toEqual(['never']);
  });

  test('the open session keeps its project out of Quiet, and nothing is quiet before sessions load', () => {
    expect([...resolve({}, { openProjectId: 'three' }).quietProjectIds]).toEqual(['never']);
    expect([...resolve({}, { sessionsLoaded: false }).quietProjectIds]).toEqual([]);
  });
});

describe('the switcher setting', () => {
  const initial = useSessionDisplayStore.getState();
  afterEach(() => {
    useSessionDisplayStore.setState(initial, true);
    clearSidebarFocus();
  });

  test('turning it off closes the open view, moving between row and strip does not', () => {
    const { setProjectSwitcher } = useSessionDisplayStore.getState();
    focusSidebarSection('active');
    setProjectSwitcher('strip');
    expect(useSidebarSectionsUiStore.getState().focus).toEqual({ filter: 'active' });
    setProjectSwitcher('off');
    expect(useSidebarSectionsUiStore.getState().focus).toBeNull();
  });

  test('it overrides the display settings it hides, and off gives them back', () => {
    useSessionDisplayStore.setState({ splitByComputer: true, projectDisplayMode: 'single', sidebarGrouping: 'time', projectSortOrder: 'a-z' });
    const read = () => {
      const state = useSessionDisplayStore.getState();
      return [resolveSidebarGrouping(state), resolveProjectSortOrder(state), isSplitByComputer(state)];
    };
    expect(read()).toEqual(['project', 'manual', true]);
    useSessionDisplayStore.setState({ projectSwitcher: 'off' });
    expect(read()).toEqual(['time', 'a-z', false]);
  });

  test('opening a machine checkout goes back to all projects', () => {
    useSessionDisplayStore.getState().setSwitcherProjectId('other');
    revealMachineCheckout({ id: 'one' }, '/repo');
    expect(useSessionDisplayStore.getState().switcherProjectId).toBeNull();
  });
});

test('the shortcut goes round the waiting sessions and does nothing on the only one', () => {
  expect(nextWaitingSession(['a', 'b'], 'x')).toBe('a');
  expect(nextWaitingSession(['a', 'b'], 'a')).toBe('b');
  expect(nextWaitingSession(['a', 'b'], 'b')).toBe('a');
  expect(nextWaitingSession(['a'], 'a')).toBeNull();
  expect(nextWaitingSession([], null)).toBeNull();
});

test('letters tell projects with a shared name apart', () => {
  const labels = ['openchamber', 'openchamber-k8s', 'openchamber-agent-view', 'stan'];
  expect(labels.map((label) => projectLetters(label, labels))).toEqual(['Op', 'K8', 'Av', 'St']);
});

test('tile colors differ while there are enough, and a new or moved project recolors no other', () => {
  const projects = Array.from({ length: 8 }, (_, index) => ({ id: `project-${index}`, addedAt: index }));
  const colors = projectTileColors(projects);
  expect(new Set(colors.values()).size).toBe(8);
  const later = projectTileColors([{ id: 'a-new-one', addedAt: 99 }, ...[...projects].reverse()]);
  expect(projects.map(({ id }) => later.get(id))).toEqual(projects.map(({ id }) => colors.get(id)));
  expect(later.get('a-new-one')).toBeDefined();
});

describe('splitSwitcherRow', () => {
  const entries = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ project: { id } }));
  const ids = (list: readonly { project: { id: string } }[]) => list.map((entry) => entry.project.id).join('');

  test('shows every project when they fit, and keeps quiet ones and the overflow under More', () => {
    expect(ids(splitSwitcherRow(entries, new Set(), { width: 148, height: 28 }, null).shown)).toBe('abcde');
    const narrow = splitSwitcherRow(entries, new Set(), { width: 147, height: 28 }, null);
    expect([ids(narrow.shown), ids(narrow.rest)]).toEqual(['abc', 'de']);
    const quiet = splitSwitcherRow(entries, new Set(['b']), { width: 400, height: 28 }, null);
    expect([ids(quiet.shown), ids(quiet.rest)]).toEqual(['acde', 'b']);
  });

  test('the picked project always shows, and picking one takes no room from the others', () => {
    const strip = { width: 118, height: 28 };
    expect(ids(splitSwitcherRow(entries, new Set(), strip, null).shown)).toBe('abc');
    expect(ids(splitSwitcherRow(entries, new Set(), strip, 'b').shown)).toBe('abc');
    const quiet = splitSwitcherRow(entries, new Set(['e']), strip, 'e');
    expect([ids(quiet.shown), ids(quiet.rest)]).toEqual(['abe', 'cd']);
  });

  test('a larger interface size fits fewer icons in the same width', () => {
    const scaled = splitSwitcherRow(entries, new Set(), { width: 148, height: 30.8 }, null);
    expect([ids(scaled.shown), ids(scaled.rest)]).toEqual(['abc', 'de']);
    expect(ids(splitSwitcherRow(entries, new Set(), { width: 148 * 1.1, height: 30.8 }, null).shown)).toBe('abcde');
  });
});

describe('project order', () => {
  const blocks: SessionSidebarBlock[] = [
    { kind: 'pinned' },
    { kind: 'project-group', id: 'g', name: 'Personal', projectIds: ['a', 'b', 'q'], hideWhenEmpty: false, preview: false },
    { kind: 'projects', excludedProjectIds: new Set(['a', 'b', 'q']) },
    { kind: 'chats' },
  ];

  test('a group keeps its own order and quiet projects follow the last group', () => {
    const arranged = foldQuietProjects(blocks, { name: 'Quiet', projectIds: new Set(['q']) });
    expect(arranged.map((block) => block.kind)).toEqual(['pinned', 'project-group', 'projects', 'quiet-projects', 'chats']);
    expect(arranged[1]).toMatchObject({ projectIds: ['a', 'b'] });
  });

  test('Chats loses its heading only where the switcher names the place', () => {
    const chats = (panel: 'chats' | 'pinned', namesPlace: boolean) => arrangeForSwitcher([{ kind: 'chats' }], {
      panel, namesPlace, oneProject: false, quiet: { name: 'Quiet', projectIds: new Set() },
    })[0];
    expect(chats('chats', true)).toMatchObject({ unheaded: true });
    expect(chats('chats', false)).toMatchObject({ unheaded: false });
    expect(chats('pinned', true)).toMatchObject({ unheaded: false });
  });

  test('a section has the same icon on this computer and on another one', () => {
    expect([captionIcon('projects'), captionIcon('section:node-1/projects')]).toEqual(['apps', 'apps']);
    expect([activityIcon('chats'), activityIcon('section:node-1/chats')]).toEqual(['chat-1', 'chat-1']);
    expect(captionIcon('section:g1')).toBe('folders');
  });
});
