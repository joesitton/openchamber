import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import type { Session } from '@/lib/opencode/model';
import type { ProjectSection } from './projects/sessionProjectRender';
import { SessionSidebarRows } from './SessionSidebarRows';
import { buildSessionSidebarRowModel, QUIET_PROJECTS_KEY } from './sessionSidebarRowModel';

const ROW = 32;
const VIEWPORT = 20 * ROW;

const model = (collapsedProjects: ReadonlySet<string>, overrides: Partial<Parameters<typeof buildSessionSidebarRowModel>[0]> = {}) => {
  const sections: ProjectSection[] = ['a', 'b'].map((id) => ({
    project: { id, normalizedPath: `/${id}` },
    groups: [{
      id: 'main', label: 'main', branch: null, description: null, isMain: true, worktree: null, directory: `/${id}`, folderScopeKey: `/${id}`,
      sessions: Array.from({ length: 100 }, (_, index) => ({
        // SAFETY: the row model and the stub row read only these session fields.
        session: { id: `${id}-${index}`, title: `${id}-${index}`, directory: `/${id}`, time: { created: 1, updated: 1 } } as Session,
        children: [],
        worktree: null,
      })),
    }],
  }));
  return buildSessionSidebarRowModel({
    mode: 'normal', sections, authoritativeSections: sections, chatGroup: null, workEntries: [], foldersMap: {},
    collapsedProjects: new Set(collapsedProjects), collapsedGroups: new Set(), collapsedFolders: new Set(), collapsedActivities: new Set(),
    expandedParents: new Set(), visibleCountByContainer: new Map([['a:main', 100], ['b:main', 100]]), pinnedSessionIds: new Set(), sessionOrderIndex: new Map(),
    groupStatusByKey: new Map(), folderAuthorityByOwner: new Map(), sessionOwnerById: new Map(),
    activeProjectId: 'a', singleProjectMode: false, singleProjectId: null, showOnlyMainWorkspace: false, hideDirectoryControls: false,
    ...overrides,
  });
};
const OPEN = model(new Set());
const CLOSED = model(new Set(['a']));
const noPins: ReadonlySet<number> = new Set();
const ignoreFirstVisible = () => undefined;

describe('SessionSidebarRows header motion', () => {
  let dom: Window;
  let root: Root;
  let scroller: HTMLElement;
  let running: Set<Element>;
  let mounts: number;
  let previous: (readonly [string, PropertyDescriptor | undefined])[];

  function Row({ label }: { label: string }) {
    React.useEffect(() => { mounts += 1; }, []);
    return <span>{label}</span>;
  }
  const render = (next: typeof OPEN) => act(async () => root.render(
    <SessionSidebarRows
      model={next}
      scrollElement={scroller}
      pinnedRowIndexes={noPins}
      renderRow={(row) => <Row label={row.key} />}
      onFirstVisibleIndexChange={ignoreFirstVisible}
    />,
  ));
  const toggle = async (from: typeof OPEN, to: typeof OPEN) => {
    await render(from);
    mounts = 0;
    await render(to);
    expect(running.size).toBeGreaterThan(0);
  };
  const scrollTo = (top: number) => act(async () => {
    scroller.scrollTop = top;
    scroller.dispatchEvent(new Event('scroll'));
  });
  // Every pixel of the viewport is drawn by exactly one row at its resting place.
  const expectSettledViewport = () => {
    expect(running.size).toBe(0);
    const starts = [...scroller.querySelectorAll<HTMLElement>('[data-sidebar-row-key]')]
      .map((element) => Number(element.dataset.sidebarVirtualStart))
      .filter((start) => start + ROW > scroller.scrollTop && start < scroller.scrollTop + VIEWPORT)
      .sort((left, right) => left - right);
    expect(starts[0]).toBeLessThanOrEqual(scroller.scrollTop);
    starts.slice(1).forEach((start, index) => expect(start).toBe(starts[index] + ROW));
    expect(starts[starts.length - 1] + ROW).toBeGreaterThanOrEqual(scroller.scrollTop + VIEWPORT);
  };

  beforeEach(() => {
    dom = new Window();
    running = new Set();
    mounts = 0;
    const globals = {
      window: dom,
      document: dom.document,
      HTMLElement: dom.HTMLElement,
      Event: dom.Event,
      getComputedStyle: dom.getComputedStyle.bind(dom),
      IS_REACT_ACT_ENVIRONMENT: true,
    };
    previous = Object.keys(globals).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
    for (const [name, value] of Object.entries(globals)) {
      Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    }
    Object.defineProperties(dom.HTMLElement.prototype, {
      offsetHeight: { configurable: true, get(this: HTMLElement) { return this === scroller ? VIEWPORT : ROW; } },
      offsetWidth: { configurable: true, get: () => 300 },
      clientHeight: { configurable: true, get: () => VIEWPORT },
      // The motion stays mid-way until something cancels it.
      animate: {
        configurable: true,
        value(this: HTMLElement) {
          running.add(this);
          return { finished: new Promise(() => undefined), cancel: () => running.delete(this) };
        },
      },
    });
    scroller = document.createElement('div');
    document.body.append(scroller);
    root = createRoot(scroller);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
    await dom.happyDOM.close();
  });

  test('a toggle on a still list prepares no rows past the viewport', async () => {
    await toggle(OPEN, CLOSED);
    expect(scroller.querySelectorAll('[data-sidebar-ghost]')).toHaveLength(VIEWPORT / ROW);
    // The viewport's rows, the ones leaving it, and the 24 rows the virtualizer draws ahead.
    expect(mounts).toBeLessThanOrEqual(66);
    await toggle(CLOSED, OPEN);
    expect(mounts).toBeLessThanOrEqual(66);
  });

  test('a short scroll past the old edge while a long section closes leaves no blank strip', async () => {
    await toggle(OPEN, CLOSED);
    await scrollTo(2 * ROW);
    expectSettledViewport();
  });

  test('a full-viewport scroll during the motion leaves no overlapping rows', async () => {
    await toggle(OPEN, CLOSED);
    await scrollTo(VIEWPORT);
    expectSettledViewport();
    await scrollTo(0);
    await toggle(CLOSED, OPEN);
    await scrollTo(VIEWPORT);
    expectSettledViewport();
  });

  test('opening Quiet projects at the end of the list scrolls them into view as part of the motion', async () => {
    const quiet = (open: boolean) => model(new Set(['b']), {
      blocks: [{ kind: 'projects', excludedProjectIds: new Set(['b']) }, { kind: 'quiet-projects', name: 'Quiet', projectIds: new Set(['b']) }],
      collapsedActivities: new Set(open ? [QUIET_PROJECTS_KEY] : []),
    });
    await render(quiet(false));
    const list = scroller.querySelector<HTMLElement>('[data-sidebar-virtual-ready]');
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => Number.parseFloat(list?.style.height ?? '') });
    const closedEnd = scroller.scrollHeight - VIEWPORT;
    await scrollTo(closedEnd);
    await render(quiet(true));
    const opened = scroller.scrollHeight - closedEnd - VIEWPORT;
    expect(opened).toBeGreaterThan(0);
    expect(scroller.scrollTop).toBe(closedEnd + opened);
    const moving = scroller.querySelector('[data-sidebar-virtual-rows]');
    expect(moving && running.has(moving)).toBe(true);
    // The see-through window cuts rows out behind the header on the list itself, so that one stays put.
    expect(list && running.has(list)).toBe(false);
    // The scroll event of that move must not end the motion it belongs to.
    await scrollTo(scroller.scrollTop);
    expect(moving && running.has(moving)).toBe(true);
  });

  test('starting and settling the motion draws no resting row again', async () => {
    const drawn = new Map<string, number>();
    function CountedRow({ label }: { label: string }) {
      drawn.set(label, (drawn.get(label) ?? 0) + 1);
      return <span>{label}</span>;
    }
    const renderRow = (row: (typeof OPEN)['rows'][number]) => <CountedRow label={row.key} />;
    const draw = (next: typeof OPEN) => act(async () => root.render(
      <SessionSidebarRows model={next} scrollElement={scroller} pinnedRowIndexes={noPins} renderRow={renderRow} onFirstVisibleIndexChange={ignoreFirstVisible} />,
    ));
    await draw(OPEN);
    drawn.clear();
    await draw(CLOSED);
    expect(running.size).toBeGreaterThan(0);
    await scrollTo(ROW);
    expect(running.size).toBe(0);
    const resting = [...scroller.querySelectorAll<HTMLElement>('[data-sidebar-row-key]')].flatMap((element) => element.dataset.sidebarRowKey ?? []);
    expect(resting.length).toBeGreaterThan(0);
    expect(resting.filter((key) => (drawn.get(key) ?? 0) > 1)).toEqual([]);
  });

  test('a scroll event that moves nothing keeps the motion', async () => {
    await toggle(OPEN, CLOSED);
    await scrollTo(0);
    expect(running.size).toBeGreaterThan(0);
  });
});
