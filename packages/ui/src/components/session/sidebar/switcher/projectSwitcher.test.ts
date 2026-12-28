import { afterEach, describe, expect, test } from 'bun:test';
import { revealMachineCheckout } from '@/hooks/useMachineCheckoutNavigation';
import { isSplitByComputer, resolveProjectSortOrder, resolveSidebarGrouping, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { clearSidebarFocus, focusSidebarSection, useSidebarSectionsUiStore } from '../sections/sectionActions';
import type { Session } from '@/lib/opencode/model';
import { ATTENTION_FOCUS_SECTION_ID, EMPTY_SIDEBAR_SECTION_FILTER, type CustomSidebarSection } from '@/lib/sidebarSections';
import { collectEmptiedWorktrees } from '../list/sectionPlacement';
import { resolveVisibleSidebarSections } from '../sections/sectionMembership';
import { EMPTY_SIDEBAR_LIVE_FACTS } from '../sections/workFacts';
import { arrangeForOneProject, arrangeProjectsByUse, splitSharedBlocks, type SessionSidebarBlock } from '../sessionSidebarBlocks';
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

describe('one place per session', () => {
  const sections = [
    { kind: 'builtin', id: 'pinned' } as const,
    custom('recent', { filter: { ...EMPTY_SIDEBAR_SECTION_FILTER, activity: 'today' } }),
    custom('release', { filter: { ...EMPTY_SIDEBAR_SECTION_FILTER, pins: ['release'] } }),
    custom('clients', { grouping: 'project', claims: true }),
    { kind: 'builtin', id: 'work' } as const,
    { kind: 'builtin', id: 'projects' } as const,
  ];
  const visible = (oneHome: boolean, focus: CustomSidebarSection | null = null) => resolveVisibleSidebarSections({
    focus, sections, hiddenSections: [], draft: null, draftIsNew: false, show: { chats: true, pinned: true, work: true },
    keepWorkInPlace: true, keepPinnedInPlace: true, customSections: true, pages: false, oneHome,
  }).map((entry) => (entry.kind === 'custom' ? `${entry.section.id}:${entry.section.claims}` : 'claims' in entry ? `${entry.kind}:${entry.claims}` : entry.kind));

  test('pins leave their project and sections that repeat sessions step aside', () => {
    expect(visible(true)).toEqual(['pinned:true', 'release:true', 'clients:true', 'projects']);
    expect(visible(false)).toEqual(['pinned:false', 'recent:false', 'release:false', 'clients:true', 'work:false', 'projects']);
  });

  test('Needs you leaves the pins above it as they are', () => {
    expect(visible(true, custom('needs'))).toEqual(['pinned:true', 'release:true', 'needs:false']);
    expect(visible(false, custom('needs'))).toEqual(['needs:false']);
  });
});

test('a worktree leaves its project once all its sessions moved, unless it holds a draft', () => {
  const work = (id: string, sessionIds: string[]) => ({
    kind: 'group' as const, key: `p:${id}`, projectId: 'p',
    group: {
      id, label: id, branch: id, description: null, isMain: false, directory: `/${id}`, worktree: null,
      sessions: sessionIds.map((sessionId) => ({ session: session(sessionId), children: [], worktree: null })),
    },
  });
  const works = [work('all', ['a', 'b']), work('some', ['a', 'c']), work('empty', []), work('draft', ['b'])];
  expect(collectEmptiedWorktrees(works, new Set(['a', 'b']), new Map([['p:draft', []]]))).toEqual(['p:all']);
});

describe('resolveSwitcherStatus', () => {
  const resolve = (live: Partial<typeof EMPTY_SIDEBAR_LIVE_FACTS>, use: { sessionsLoaded?: boolean; openProjectId?: string } = {}) => resolveSwitcherStatus({
    sessionsLoaded: use.sessionsLoaded ?? true,
    openProjectId: use.openProjectId ?? null,
    sessions: [session('a'), session('a-child', { parentID: 'a' }), session('b'), session('c'), session('old', { time: { created: 1, updated: NOW - 8 * DAY } }), session('chat')],
    nestedSessionIds: new Set(['a-child']),
    rootOf: new Map([['a', 'a'], ['a-child', 'a'], ['b', 'b'], ['c', 'c']]),
    live: { ...EMPTY_SIDEBAR_LIVE_FACTS, ...live },
    projectOf: (id) => ({ a: 'one', b: 'one', c: 'two', old: 'three' } as Record<string, string>)[id] ?? null,
    projects: [{ id: 'one' }, { id: 'two' }, { id: 'three' }, { id: 'new', addedAt: NOW - DAY }, { id: 'never' }],
    sessionsByProject: new Map([
      ['one', [session('a')]], ['two', [session('c')]], ['three', [session('old', { time: { created: 1, updated: NOW - 8 * DAY } })]],
    ]),
    now: NOW,
  });

  test('a question from a subagent marks its top session and wins over running', () => {
    const status = resolve({ activeIds: new Set(['a', 'a-child', 'b', 'c']), blockingIds: new Set(['a-child']) });
    expect(status.needs).toEqual(['a']);
    expect(status.running).toBe(3);
    expect(status.marks.get('one')).toBe('needs');
    expect(status.marks.get('two')).toBe('running');
    expect([...status.liveRootIds]).toEqual(['a', 'b', 'c']);
  });

  test('a waiting chat counts though it has no project', () => {
    const status = resolve({ blockingIds: new Set(['chat']) });
    expect(status.needs).toEqual(['chat']);
    expect(status.marks.size).toBe(0);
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

  test('turning it off ends the Needs you filter, moving between row and strip does not', () => {
    const { setProjectSwitcher } = useSessionDisplayStore.getState();
    focusSidebarSection('needs');
    setProjectSwitcher('strip');
    expect(useSidebarSectionsUiStore.getState().focus).toEqual({ filter: 'needs' });
    setProjectSwitcher('off');
    expect(useSidebarSectionsUiStore.getState().focus).toBeNull();
  });

  test('it overrides the display settings it hides, and off gives them back', () => {
    useSessionDisplayStore.setState({ splitByComputer: true, projectDisplayMode: 'single', sidebarGrouping: 'time', projectSortOrder: 'a-z' });
    const read = () => {
      const state = useSessionDisplayStore.getState();
      return [resolveSidebarGrouping(state), resolveProjectSortOrder(state), isSplitByComputer(state)];
    };
    expect(read()).toEqual(['project', 'recent', true]);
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
    expect(ids(splitSwitcherRow(entries, new Set(), 30 * 6).shown)).toBe('abcde');
    const narrow = splitSwitcherRow(entries, new Set(), 30 * 5);
    expect([ids(narrow.shown), ids(narrow.rest)]).toEqual(['abc', 'de']);
    const quiet = splitSwitcherRow(entries, new Set(['b']), 300);
    expect([ids(quiet.shown), ids(quiet.rest)]).toEqual(['acde', 'b']);
  });
});

describe('project order', () => {
  const blocks: SessionSidebarBlock[] = [
    { kind: 'pinned' },
    { kind: 'project-group', id: 'g', name: 'Personal', projectIds: ['a', 'b', 'q'], hideWhenEmpty: false, preview: false },
    { kind: 'projects', excludedProjectIds: new Set(['a', 'b', 'q']) },
    { kind: 'chats' },
  ];

  test('groups list by use and quiet projects follow the last group', () => {
    const arranged = arrangeProjectsByUse(blocks, ['b', 'q', 'a'], { name: 'Quiet', projectIds: new Set(['q']) });
    expect(arranged.map((block) => block.kind)).toEqual(['pinned', 'project-group', 'projects', 'quiet-projects', 'chats']);
    expect(arranged[1]).toMatchObject({ projectIds: ['b', 'a'] });
  });

  const kinds = (list: readonly SessionSidebarBlock[]) => list.map((block) => block.kind);
  const list = (id: string): SessionSidebarBlock => ({ kind: 'custom', id, name: id, entries: [], hideWhenEmpty: false, preview: false });

  test('Chats and pins list above the project panel, and the panel shows the picked project alone', () => {
    const { shared, panel } = splitSharedBlocks([...blocks, list('release')]);
    expect(kinds(shared)).toEqual(['pinned', 'chats', 'custom']);
    expect(kinds(panel)).toEqual(['project-group', 'projects']);
    expect(kinds(arrangeForOneProject(panel))).toEqual(['projects']);
  });

  test('another computer keeps its own Chats and pins, and Needs you fills the panel', () => {
    const { shared, panel } = splitSharedBlocks([{ kind: 'computer', nodeId: null, name: 'desk' }, ...blocks, { kind: 'computer', nodeId: 'n', name: 'studio' }, { kind: 'chats' }]);
    expect(kinds(shared)).toEqual(['pinned', 'chats']);
    expect(kinds(panel)).toEqual(['computer', 'project-group', 'projects', 'computer', 'chats']);
    const focus = splitSharedBlocks([{ kind: 'computer', nodeId: null, name: 'desk' }, { kind: 'pinned' }, list(ATTENTION_FOCUS_SECTION_ID), { kind: 'computer', nodeId: 'n', name: 'studio' }, { kind: 'chats' }]);
    expect([kinds(focus.shared), kinds(arrangeForOneProject(focus.panel))]).toEqual([['pinned'], ['custom']]);
  });
});
