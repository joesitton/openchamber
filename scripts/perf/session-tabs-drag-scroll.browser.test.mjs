import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { CdpClient, createPageTarget, DESKTOP_MOUSE_ARGS, launchChrome, reservePort, resolveChrome, wait } from './cdp.mjs';
import { createFixtureDir, serveFixture } from './fixture-page.mjs';

/** The header tab strip with eight tabs, rendered from the app's own component and CSS. */
async function createTabsFixture() {
  const fixture = createFixtureDir('session-tabs-drag-scroll');
  const publicDir = path.join(fixture, 'public');
  mkdirSync(publicDir);
  writeFileSync(path.join(fixture, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><div id="root"></div><script type="module" src="/fixture.tsx"></script></body></html>');
  writeFileSync(path.join(fixture, 'fixture.tsx'), `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { SessionTabsStrip } from '@/components/layout/SessionTabsStrip';
    import { GuestStatusViewBody } from '@/components/chat/work-status/WorkStatusGuestView';
    import { HoverTooltip } from '@/components/ui/row-tooltip';
    import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
    import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
    import { SortableTabsStrip } from '@/components/ui/sortable-tabs-strip';
    import { DraggableSessionRow, SessionFolderDndScope } from '@/components/session/sidebar/folders/sessionFolderDnd';
    import { CrossfadeZoneHeader, CrossfadeZoneHeaders } from '@/components/session/sidebar/projects/CrossfadeZoneHeaders';
    import { SortableSidebarSection } from '@/components/session/sidebar/projects/SortableSidebarSection';
    import { sectionDragId } from '@/components/session/sidebar/projects/sectionDrag';
    import { SortableList } from '@/components/session/sidebar/sections/SidebarPanelRows';
    import { ProjectSwitcherRow } from '@/components/session/sidebar/switcher/ProjectSwitcher';
    import { ThemeSystemProvider } from '@/contexts/ThemeSystemContext';
    import { I18nProvider, useI18n } from '@/lib/i18n';
    import { SyncContext, SyncRuntimeContext } from '@/sync/sync-runtime-context';
    import { useSessionTabsStore } from '@/stores/useSessionTabsStore';
    import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
    import { readHostBlockingRequestsSnapshot, useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
    import { useSessionUIStore } from '@/sync/session-ui-store';
    import { ChildStoreManager } from '@/sync/child-store';
    import { setSyncRefs } from '@/sync/sync-refs';
    import { useConfigStore } from '@/stores/useConfigStore';
    import { useGlobalSessionStatusStore } from '@/sync/global-session-status';
    import { useSessionActivityTimingStore } from '@/sync/session-activity-timing';
    import { useProjectsStore } from '@/stores/useProjectsStore';
    import { useUIStore } from '@/stores/useUIStore';
    import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
    import '@/index.css';

    const directory = '/fixture/project';
    const ids = Array.from({ length: 8 }, (_, index) => 'ses_fixture_' + index);
    useGlobalSessionsStore.setState({
      activeSessions: ids.map((id, index) => ({ id, title: 'Session ' + (index + 1) + (index === 7 ? ' with a title that is a whole question'.repeat(12) : ''), directory, time: { created: 1, updated: 1 } })),
      hasLoaded: true,
    });
    useSessionTabsStore.setState({ tabIds: ids, previewTabId: null, scope: 'global', sets: {} });
    window.__switchTo = (number) => useSessionUIStore.setState({ currentSessionId: ids[number - 1] });
    window.__touchSessions = () => useGlobalSessionsStore.setState((state) => ({ activeSessions: state.activeSessions.map((session) => ({ ...session, time: { ...session.time, updated: Date.now() } })) }));
    window.__addProject = () => useProjectsStore.setState({ projects: [{ id: 'fixture', path: directory, label: 'Fixture' }] });
    window.__setRunning = (number, startedAt) => {
      useGlobalSessionStatusStore.setState({ activeSessionIds: new Set([ids[number - 1]]) });
      useSessionActivityTimingStore.setState({ startedAt: new Map([[ids[number - 1], startedAt]]) });
    };
    window.__resetTabs = (count = ids.length) => useSessionTabsStore.setState({ tabIds: ids.slice(0, count) });
    window.__setWaiting = (numbers) => useGlobalBlockingRequestsStore.setState({
      bySession: new Map(numbers.map((number) => [ids[number - 1], { directory, permissions: [{ id: 'per_' + number, sessionID: ids[number - 1], action: 'bash', resources: [] }], forms: [], pages: [] }])),
    });
    window.__loadWaiting = (numbers) => readHostBlockingRequestsSnapshot(async () => ({
      pending: Object.fromEntries(numbers.map((number) => [ids[number - 1], { permissions: [{ id: 'per_' + number, sessionID: ids[number - 1], action: 'bash', resources: [] }], forms: [], pages: [] }])),
    }), () => directory);
    // The fixture has no server to admit a session, so a test that opens one lets it be selected directly.
    window.__openWithoutServer = () => useSessionUIStore.setState({ setCurrentSession: (id) => useSessionUIStore.setState({ currentSessionId: id }) });
    const numberOf = (id) => ids.indexOf(id) + 1;
    window.__tabNumbers = () => useSessionTabsStore.getState().tabIds.map(numberOf);
    window.__openNumber = () => numberOf(useSessionUIStore.getState().currentSessionId);

    // Previews are off unless a test turns them on, so the other tests see the title tooltips.
    useUIStore.getState().setSessionTabPeekEnabled(false);
    useConfigStore.setState({ isConnected: true, connectionPhase: 'connected' });
    const childStores = new ChildStoreManager();
    const sessionStore = childStores.ensureChild(directory, { bootstrap: false });
    sessionStore.setState({ status: 'complete', session: useGlobalSessionsStore.getState().activeSessions });
    setSyncRefs(null, childStores, directory);
    const patchStore = (key, id, value) => sessionStore.setState((state) => ({ [key]: { ...state[key], [id]: value } }));
    window.__history = {};
    window.__retained = new Set();
    window.__reply = (number, text) => {
      const id = ids[number - 1] + '_msg_1';
      patchStore('part', id, [{ id: id + '_text', sessionID: ids[number - 1], messageID: id, type: 'text', text }]);
    };
    window.__settleForm = (number) => {
      patchStore('form', ids[number - 1], []);
      useGlobalBlockingRequestsStore.setState({ bySession: new Map() });
    };
    const messageLoader = {
      coversHistory: () => true,
      subscribe: () => () => {},
      getSnapshot: () => ({ status: 'ready' }),
      revalidateIfStale: () => false,
      touchSessionCache: () => {},
      retainSessionHistory: ({ sessionID }) => {
        window.__retained.add(numberOf(sessionID));
        return () => window.__retained.delete(numberOf(sessionID));
      },
      ensure: async ({ sessionID }) => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        const history = window.__history[numberOf(sessionID)];
        if (history === 'fails') return;
        const messages = (history ?? []).map(([role], index) => ({ id: sessionID + '_msg_' + index, sessionID, role, time: { created: index } }));
        messages.forEach(({ id }, index) => patchStore('part', id, [{ id: id + '_text', sessionID, messageID: id, type: 'text', text: history[index][1] }]));
        patchStore('message', sessionID, messages);
      },
    };
    const syncRuntime = { runtimeKey: 'fixture', childStores, messageLoader, currentDirectory: { get: () => directory, subscribe: () => () => {} } };
    const syncSystem = { ...syncRuntime, directory };
    window.__enablePeek = () => useUIStore.getState().setSessionTabPeekEnabled(true);
    window.__ask = (number, resources) => {
      const sessionID = ids[number - 1];
      const permissions = resources ? [{ id: 'per_' + number, sessionID, action: 'bash', resources }] : [];
      patchStore('permission', sessionID, permissions);
      useGlobalBlockingRequestsStore.setState({ bySession: new Map(resources ? [[sessionID, { directory, permissions, forms: [], pages: [] }]] : []) });
    };
    window.__askQuestion = (number) => {
      const sessionID = ids[number - 1];
      const forms = [{ id: 'frm_' + number, sessionID, title: 'Which one?', fields: [{ key: 'name', type: 'string', title: 'Name' }] }];
      patchStore('form', sessionID, forms);
      useGlobalBlockingRequestsStore.setState({ bySession: new Map([[sessionID, { directory, permissions: [], forms, pages: [] }]]) });
    };
    window.__replies = [];

    const chartView = { rows: ids.map((_, index) => ({ kind: 'line', id: 'chart-' + index, label: 'CPU', content: { kind: 'chart', values: [10, 20, 30] } })) };
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = String(input?.url ?? input);
      if (url.includes('/api/guests/monitor/service/request')) return Response.json({ status: 200, body: JSON.stringify(chartView) });
      if (url.includes('/permission/') && (init?.method ?? input?.method) === 'POST') {
        window.__replies.push([new URL(url, location.href).pathname, await new Request(input, init).text()]);
        return new Response(null, { status: 204 });
      }
      return realFetch(input, init);
    };
    const ignoreControls = () => {};
    const sectionScroller = React.createRef();
    const FixtureProjects = () => {
      const [shown, setShown] = React.useState(false);
      window.__setLocale = useI18n().setLocale;
      window.__showProjects = () => {
        useProjectsStore.setState({ projects: Array.from({ length: 12 }, (_, index) => ({ id: 'project-' + index, path: '/fixture/project-' + index, label: 'Project ' + index })) });
        setShown(true);
      };
      window.__pickProject = (id) => useSessionDisplayStore.getState().setSwitcherProjectId(id);
      window.__projectOrder = () => [...document.querySelectorAll('.fixture-projects button[aria-label^="Project "]')].map((button) => Number(button.getAttribute('aria-label').slice(8)));
      return shown ? <div className="fixture-projects" style={{ position: 'absolute', left: 0, top: 50, width: 260 }}><ProjectSwitcherRow /></div> : null;
    };
    const FixtureTabs = () => {
      const [inSidebar, setInSidebar] = React.useState(false);
      const [host, setHost] = React.useState(null);
      window.__showInSidebar = () => setInSidebar(true);
      const tabs = (
        <SessionTabsStrip sidebar={inSidebar ? { host } : undefined} renderMenu={({ session, components: { Item } }) => <Item onClick={() => { window.__picked = session.id; }}>Pick</Item>}>active session</SessionTabsStrip>
      );
      return (
        <>
          <div className="app-region-drag" style={{ height: 40, width: 560, marginLeft: 220 }}>{inSidebar ? null : tabs}</div>
          {inSidebar ? <div ref={setHost} data-left-sidebar="" className="fixture-sidebar bg-background" style={{ position: 'absolute', zIndex: 20, left: 0, top: 0, width: 200, height: 160, display: 'flex', flexDirection: 'column' }} /> : null}
          {inSidebar ? tabs : null}
        </>
      );
    };

    createRoot(document.getElementById('root')).render(
      <I18nProvider>
        <ThemeSystemProvider>
          <TooltipProvider skipDelayDuration={150}>
            <SyncContext.Provider value={syncSystem}>
            <SyncRuntimeContext.Provider value={syncRuntime}>
              <FixtureTabs />
              <FixtureProjects />
              <div className="fixture-panel-tabs" style={{ position: 'absolute', left: 20, top: 250, height: 32, width: 400 }}>
                <SortableTabsStrip
                  items={['One', 'Two', 'Three'].map((label) => ({ id: label, label }))}
                  activeId="One"
                  onSelect={ignoreControls}
                  onReorder={ignoreControls}
                  tabContextMenu={() => <ContextMenuItem>Pick</ContextMenuItem>}
                />
              </div>
              <CrossfadeZoneHeaders scrollRef={sectionScroller}>
                <div ref={sectionScroller} className="fixture-section" style={{ position: 'absolute', left: 150, top: 100, height: 120, width: 130, overflowY: 'auto' }}>
                  <SortableList ids={[sectionDragId('pinned')]} onReorder={ignoreControls}>
                    <SortableSidebarSection sectionId="pinned" sortGroup="sections" rowKey="pinned" disabled={false} label="Pinned">
                      <CrossfadeZoneHeader>Pinned header</CrossfadeZoneHeader>
                    </SortableSidebarSection>
                  </SortableList>
                </div>
              </CrossfadeZoneHeaders>
              <div className="fixture-session-row" style={{ position: 'absolute', left: 540, top: 250, height: 32, width: 200 }}>
                <SessionFolderDndScope scopeKey="fixture" ownerKey="fixture" hasFolders onSessionDroppedOnFolder={ignoreControls}>
                  <DraggableSessionRow sessionId="row" ownerKey="fixture" sessionDirectory={directory} sessionTitle="Row">
                    <ContextMenu>
                      <ContextMenuTrigger render={<div />}>Sidebar row</ContextMenuTrigger>
                      <ContextMenuContent><ContextMenuItem>Pick</ContextMenuItem></ContextMenuContent>
                    </ContextMenu>
                  </DraggableSessionRow>
                </SessionFolderDndScope>
              </div>
              <div className="fixture-list" style={{ height: 120, width: 120, marginTop: 60, overflowY: 'auto' }}>
                {ids.map((id, index) => (
                  <HoverTooltip key={id} label={'Row ' + (index + 1)}>
                    <button type="button" style={{ display: 'block', height: 40, width: 100 }}>{index + 1}</button>
                  </HoverTooltip>
                ))}
              </div>
              <div className="fixture-instant-list" style={{ position: 'absolute', left: 300, top: 100, height: 120, width: 120, overflowY: 'auto' }}>
                {ids.map((id, index) => (
                  <Tooltip key={id} delayDuration={0}>
                    <TooltipTrigger asChild><button type="button" style={{ display: 'block', height: 40, width: 100 }}>{index + 1}</button></TooltipTrigger>
                    <TooltipContent>{'Chip ' + (index + 1)}</TooltipContent>
                  </Tooltip>
                ))}
              </div>
              <div className="fixture-charts" style={{ position: 'absolute', left: 500, top: 100, height: 120, width: 240, overflowY: 'auto' }}>
                <GuestStatusViewBody guestId="monitor" source={{ path: '/status', interval: 60_000 }} directory={null} sessionId={null} onStatusControls={ignoreControls} />
              </div>
            </SyncRuntimeContext.Provider>
            </SyncContext.Provider>
          </TooltipProvider>
        </ThemeSystemProvider>
      </I18nProvider>,
    );
  `);
  return { fixture, ...await serveFixture({ root: fixture }) };
}

let chrome;
try {
  chrome = resolveChrome(process.env.OPENCHAMBER_TEST_CHROME);
} catch (error) {
  if (process.env.OPENCHAMBER_TEST_CHROME) throw error;
}

async function withFixtureStrip(run) {
  const fixture = await createTabsFixture();
  let browser;
  let client;
  try {
    const port = await reservePort();
    browser = launchChrome({ chrome, port, profileDir: path.join(fixture.fixture, 'profile'), headless: true, extraArgs: ['--no-sandbox', '--disable-dev-shm-usage', ...DESKTOP_MOUSE_ARGS] });
    const target = await createPageTarget(port);
    client = new CdpClient(target.webSocketDebuggerUrl);
    await client.connect();
    const evaluate = async (expression) => {
      const result = await client.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      assert.equal(result.exceptionDetails, undefined, result.exceptionDetails?.exception?.description);
      return result.result.value;
    };
    await client.send('Page.enable');
    await client.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 300, deviceScaleFactor: 1, mobile: false });
    const loaded = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: fixture.url });
    await loaded;
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline && (await evaluate('document.querySelectorAll(".session-tab-slot").length')) < 8) await wait(50);
    assert.equal(await evaluate('document.querySelectorAll(".session-tab-slot").length'), 8, 'the fixture strip renders its tabs');
    await run({ client, evaluate });
  } finally {
    client?.close();
    if (browser && browser.exitCode === null) {
      const exited = once(browser, 'exit');
      browser.kill('SIGTERM');
      await Promise.race([exited, wait(3_000)]);
      if (browser.exitCode === null) browser.kill('SIGKILL');
    }
    await fixture.close();
  }
}

const browserTest = { skip: !chrome && 'Set OPENCHAMBER_TEST_CHROME to run the browser regression', timeout: 120_000 };

/** The open tab's foot curves out this far into the bar on each side. */
const TAB_FOOT_PX = 8;

/**
 * Dragging a header tab toward an edge auto-scrolls the strip. The dragged tab
 * used to stay inside the scroller, and its own drag translate counted toward
 * the scroller's overflow: every scroll grew the tab's translate, which grew
 * the range that allowed the next scroll. The bar then slid away under the
 * pointer without end and snapped back on release. The strip must stop at the
 * end of its tabs and stay there.
 */
test('the header tab strip stops at the end of its tabs while a tab is dragged', browserTest, () => withFixtureStrip(async ({ client, evaluate }) => {

  const strip = await evaluate(`(() => {
    const scroller = document.querySelector('.session-tabs-scroll');
    const first = scroller.querySelector('.session-tab-slot');
    const view = scroller.getBoundingClientRect();
    const tab = first.getBoundingClientRect();
    return {
      max: scroller.scrollWidth - scroller.clientWidth,
      view: { left: view.left, right: view.right, top: view.top, bottom: view.bottom },
      tab: { left: tab.left, right: tab.right, top: tab.top, bottom: tab.bottom },
    };
  })()`);
  assert.ok(strip.max > 100, `the fixture strip overflows: ${JSON.stringify(strip)}`);

  const dispatch = (type, x, y) => client.send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: 'left',
    buttons: type === 'mouseReleased' ? 0 : 1,
    clickCount: 1,
    pointerType: 'mouse',
  });

  const startX = Math.round((strip.tab.left + strip.tab.right) / 2);
  const startY = Math.round((strip.tab.top + strip.tab.bottom) / 2);
  const endX = Math.round(strip.view.right - 8);

  await evaluate(`(() => {
    window.__scrollSamples = [];
    window.__scrollTimer = setInterval(() => {
      const scroller = document.querySelector('.session-tabs-scroll');
      if (scroller) window.__scrollSamples.push(Math.round(scroller.scrollLeft));
    }, 50);
  })()`);
  await dispatch('mousePressed', startX, startY);
  await wait(120);
  for (let step = 1; step <= 24; step += 1) {
    await dispatch('mouseMoved', Math.round(startX + ((endX - startX) * step) / 24), startY);
    await wait(40);
  }
  // Hold at the edge until the strip stops moving, or until a runaway loop has
  // had time to show itself. The pointer stays on the edge the whole time, so
  // a strip that stops is the end of the tabs, not a missed scroll.
  const scrollLeft = () => evaluate(`(() => { const scroller = document.querySelector('.session-tabs-scroll'); return Math.round(scroller.scrollLeft); })()`);
  const holdDeadline = Date.now() + 4_000;
  let held = await scrollLeft();
  let stillSince = Date.now();
  while (Date.now() < holdDeadline) {
    await wait(50);
    const current = await scrollLeft();
    if (current !== held) {
      held = current;
      stillSince = Date.now();
    } else if (Date.now() - stillSince >= 250) {
      break;
    }
  }
  const duringDrag = await evaluate(`({
    samples: window.__scrollSamples.slice(),
    dragging: [...document.querySelectorAll('.session-tab-slot')].some((slot) => slot.style.transform !== ''),
  })`);
  await dispatch('mouseReleased', endX, startY);
  await wait(600);
  const settled = await evaluate(`(() => {
    clearInterval(window.__scrollTimer);
    const scroller = document.querySelector('.session-tabs-scroll');
    const slots = [...scroller.querySelectorAll('.session-tab-slot')];
    const last = slots[slots.length - 1].getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    return {
      scrollLeft: Math.round(scroller.scrollLeft),
      lastRight: Math.round(last.right),
      viewRight: Math.round(view.right),
    };
  })()`);

  assert.ok(duringDrag.dragging, 'the tab drag started');
  assert.ok(duringDrag.samples.length > 10, `the strip was sampled during the drag: ${JSON.stringify(duringDrag.samples)}`);
  const farthest = Math.max(...duringDrag.samples);
  assert.ok(farthest <= strip.max + 1, `the strip scrolled ${farthest}px past a scroll range of ${strip.max}px: ${JSON.stringify(duringDrag.samples)}`);
  assert.ok(Math.abs(settled.scrollLeft - strip.max) <= 1, `the strip stays at its end after the drop: ${settled.scrollLeft} against ${strip.max}`);
  assert.ok(Math.abs(settled.viewRight - settled.lastRight - TAB_FOOT_PX) <= 1, `the scroll range ends with the last tab and room for its foot: ${settled.lastRight} against ${settled.viewRight}`);
}));

/**
 * Electron counts a no-drag element at its full layout box, even where the
 * tab strip clips it. -webkit-app-region is inherited, so any element inside
 * the overflowing strip that is wider than the strip and keeps a no-drag
 * region blocks window dragging over the sidebar's top strip next to it.
 */
test('the overflowing desktop tab strip keeps every no-drag region inside its viewport', browserTest, () => withFixtureStrip(async ({ evaluate }) => {
  const leaks = await evaluate(`(async () => {
    document.documentElement.classList.add('desktop-runtime');
    const scroller = document.querySelector('.session-tabs-scroll');
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const max = scroller.scrollWidth - scroller.clientWidth;
    const found = [];
    for (const scrollLeft of [0, Math.round(max / 2), max]) {
      scroller.scrollLeft = scrollLeft;
      await frame();
      if (!scroller.hasAttribute('data-tabs-overflow')) return 'the fixture strip does not overflow';
      const view = scroller.getBoundingClientRect();
      for (const element of scroller.querySelectorAll('*')) {
        if (getComputedStyle(element).webkitAppRegion !== 'no-drag') continue;
        const box = element.getBoundingClientRect();
        if (box.left < view.left - 0.5 || box.right > view.right + 0.5) {
          found.push(scrollLeft + ': ' + (element.className.baseVal ?? element.className) + ' ' + Math.round(box.left) + '..' + Math.round(box.right) + ' outside ' + Math.round(view.left) + '..' + Math.round(view.right));
        }
      }
    }
    return found;
  })()`);
  assert.deepEqual(leaks, []);
}));

/**
 * macOS keeps a scroll over a window-drag region from reaching the page, so a
 * drag region between two tabs stops the strip scrolling under the pointer.
 */
test('the overflowing desktop tab strip has no window-drag region that would swallow a scroll', browserTest, () => withFixtureStrip(async ({ evaluate }) => {
  const drags = await evaluate(`(async () => {
    document.documentElement.classList.add('desktop-runtime');
    const scroller = document.querySelector('.session-tabs-scroll');
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const max = scroller.scrollWidth - scroller.clientWidth;
    const found = [];
    for (const scrollLeft of [0, Math.round(max / 2), max]) {
      scroller.scrollLeft = scrollLeft;
      await frame();
      if (!scroller.hasAttribute('data-tabs-overflow')) return 'the fixture strip does not overflow';
      for (const element of [scroller, ...scroller.querySelectorAll('*')]) {
        for (const pseudo of [null, '::before', '::after']) {
          if (getComputedStyle(element, pseudo).webkitAppRegion !== 'drag') continue;
          found.push(scrollLeft + ': ' + (element.className.baseVal ?? element.className) + (pseudo ?? ''));
        }
      }
    }
    return found;
  })()`);
  assert.deepEqual(drags, []);
}));

const TAB = '[data-session-tab]';
const DRAGGABLES = {
  'header tab': { selector: TAB, lifted: '[data-session-tab].opacity-60' },
  'panel tab': { selector: '[data-sortable-tab-id]', lifted: '[data-sortable-tab-id].opacity-50' },
  'sidebar row': { selector: '.fixture-session-row [aria-roledescription=draggable]', lifted: '.fixture-session-row .opacity-30' },
};
const EMPTY_SPOT = { x: 5, y: 295 };

const pointer = ({ client, evaluate }) => {
  const BUTTONS = { left: 1, right: 2, middle: 4 };
  const send = (type, { x, y }, { button = 'left', held = false, ctrl = false, clickCount = 1 } = {}) => client.send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: type === 'mouseMoved' && !held ? 'none' : button,
    buttons: type === 'mousePressed' || held ? BUTTONS[button] : 0,
    clickCount: type === 'mouseMoved' ? 0 : clickCount,
    modifiers: ctrl ? 2 : 0,
    pointerType: 'mouse',
  });
  const slide = async (from, distance, options) => {
    for (let step = 1; step <= 6; step += 1) {
      await send('mouseMoved', { x: from.x + Math.round((distance * step) / 6), y: from.y }, options);
      await wait(20);
    }
    return { x: from.x + distance, y: from.y };
  };
  const click = async (at, options) => {
    await send('mousePressed', at, options);
    await send('mouseReleased', at, options);
  };
  const menuOpen = () => evaluate('!!document.querySelector("[role=menu]")');
  const waitForMenu = async (open) => {
    const deadline = Date.now() + 5_000;
    while (Date.now() < deadline && (await menuOpen()) !== open) await wait(20);
    assert.equal(await menuOpen(), open, open ? 'the menu opens' : 'the menu closes');
    await wait(150);
  };
  return {
    send,
    slide,
    click,
    waitForMenu,
    lifted: (selector) => evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((element) => element.textContent)`),
    order: () => evaluate(`[...document.querySelectorAll('${TAB}')].map((tab) => Number(tab.dataset.sessionTab.at(-1)) + 1).join('')`),
    openMenu: async (at) => {
      await send('mouseMoved', at);
      await click(at, { button: 'right' });
      await waitForMenu(true);
    },
  };
};

/**
 * A menu is portalled, but React still hands its events to the tab or row that
 * rendered it. The press that closes the menu, anywhere on the page, therefore
 * armed a drag of that tab, and a slide of 8 px during the click moved it.
 */
for (const [name, { selector, lifted }] of Object.entries(DRAGGABLES)) {
  test(`the press that closes the menu of a ${name} does not drag it`, browserTest, () => withFixtureStrip(async (page) => {
    const mouse = pointer(page);
    const { centerOf } = tooltipHelpers(page);
    const own = await centerOf(selector, 0);

    await mouse.send('mouseMoved', own);
    await mouse.send('mousePressed', own);
    const dragged = await mouse.slide(own, 30, { held: true });
    assert.equal((await mouse.lifted(lifted)).length, 1, 'an ordinary drag still starts');
    await mouse.slide(dragged, -30, { held: true });
    await mouse.send('mouseReleased', own);
    await wait(400);
    assert.deepEqual(await mouse.lifted(lifted), []);

    await mouse.openMenu(own);
    await mouse.send('mouseMoved', EMPTY_SPOT);
    await mouse.send('mousePressed', EMPTY_SPOT);
    const end = await mouse.slide(EMPTY_SPOT, 40, { held: true });
    assert.deepEqual(await mouse.lifted(lifted), [], 'sliding while closing the menu');
    await mouse.send('mouseReleased', end);
    await mouse.waitForMenu(false);

    await mouse.openMenu(own);
    const item = await centerOf('[role=menuitem]', 0);
    await mouse.send('mouseMoved', item);
    await mouse.send('mousePressed', item);
    await mouse.slide(item, 20, { held: true });
    assert.deepEqual(await mouse.lifted(lifted), [], 'sliding on a menu item');
  }));

  test(`a Mac control-click on a ${name} does not drag it`, browserTest, () => withFixtureStrip(async (page) => {
    await page.client.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/150.0.0.0 Safari/537.36' });
    const mouse = pointer(page);
    const own = await tooltipHelpers(page).centerOf(selector, 0);
    await mouse.send('mouseMoved', own);
    await mouse.send('mousePressed', own, { ctrl: true });
    await mouse.slide(own, 30, { held: true, ctrl: true });
    assert.deepEqual(await mouse.lifted(lifted), []);
  }));
}

test('a sidebar section still drags by its header while the header is pinned outside it', browserTest, () => withFixtureStrip(async (page) => {
  const mouse = pointer(page);
  const header = '.fixture-section [data-sidebar-crossfade-layer] > div';
  assert.equal(await page.evaluate(`document.querySelector('${header}')?.textContent`), 'Pinned header');
  const own = await tooltipHelpers(page).centerOf(header, 0);
  await mouse.send('mouseMoved', own);
  await mouse.send('mousePressed', own);
  await mouse.slide(own, 30, { held: true });
  assert.equal((await mouse.lifted('.fixture-section [aria-roledescription=sortable].opacity-0')).length, 1);
}));

const PROJECT_ROW = `document.querySelector('.fixture-projects [role=group]')`;
const PROJECT_BUTTON = '.fixture-projects button[aria-label^="Project "]';

test('the sidebar project row stops at its last project while one is dragged there, and drops it last', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  await evaluate('window.__showProjects()');
  await waitUntil(evaluate, `document.querySelectorAll('${PROJECT_BUTTON}').length === 12`, 'the projects to show');
  const mouse = pointer(page);
  const own = await tooltipHelpers(page).centerOf(PROJECT_BUTTON, 0);
  const row = await evaluate(`(() => { const row = ${PROJECT_ROW}; return { max: row.scrollWidth - row.clientWidth, right: row.getBoundingClientRect().right }; })()`);
  assert.ok(row.max > 50, `the row overflows: ${JSON.stringify(row)}`);
  await mouse.send('mouseMoved', own);
  await mouse.send('mousePressed', own);
  await mouse.slide(own, Math.round(row.right - 6 - own.x), { held: true });
  await wait(3_000);
  const held = await evaluate(`${PROJECT_ROW}.scrollLeft`);
  await mouse.send('mouseReleased', { x: Math.round(row.right - 6), y: own.y });
  await wait(500);
  assert.ok(Math.abs(held - row.max) <= 1, `the row scrolled to ${held} in a range of ${row.max}`);
  assert.deepEqual(await evaluate('window.__projectOrder()'), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]);
}));

test('dragging a project in a right-to-left row moves its neighbour into the gap', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  await evaluate(`window.__setLocale('ar')`);
  await waitUntil(evaluate, `document.documentElement.dir === 'rtl'`, 'the right-to-left layout');
  await evaluate('window.__showProjects()');
  await waitUntil(evaluate, `document.querySelectorAll('${PROJECT_BUTTON}').length === 12`, 'the projects to show');
  const mouse = pointer(page);
  const { centerOf } = tooltipHelpers(page);
  const box = (index) => evaluate(`(() => { const box = document.querySelectorAll('${PROJECT_BUTTON}')[${index}].getBoundingClientRect(); return { right: box.right, width: box.width }; })()`);
  await evaluate(`window.__pickProject('project-1')`);
  await wait(600);
  const gap = await box(0);
  assert.ok((await box(1)).width > gap.width + 10, 'the picked project shows its name, so it is wider');
  const own = await centerOf(PROJECT_BUTTON, 0);
  const next = await centerOf(PROJECT_BUTTON, 1);
  assert.ok(next.x < own.x, 'the next project sits to the left');
  await mouse.send('mouseMoved', own);
  await mouse.send('mousePressed', own);
  await mouse.slide(own, next.x - own.x, { held: true });
  await wait(400);
  const moved = await box(1);
  await mouse.send('mouseReleased', next);
  assert.ok(Math.abs(moved.right - gap.right) <= 1, `the neighbour starts at ${moved.right}, and the gap at ${gap.right}`);
}));

test('a button that opens a menu stays pressed until it is let go', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const mouse = pointer(page);
  const button = 'button[aria-label="All tabs"]';
  const own = await tooltipHelpers(page).centerOf(button, 0);
  const scale = () => evaluate(`getComputedStyle(document.querySelector('${button}')).scale`);
  await mouse.send('mouseMoved', own);
  for (const step of ['opens', 'closes']) {
    await mouse.send('mousePressed', own);
    await wait(400);
    assert.equal(await scale(), '0.97', `held while the menu ${step}`);
    await mouse.send('mouseReleased', own);
    await wait(400);
    assert.notEqual(await scale(), '0.97', `let go after the menu ${step}`);
  }
}));

test('a header tab lets go once the button is up, even when its release was lost', browserTest, () => withFixtureStrip(async (page) => {
  const mouse = pointer(page);
  const { centerOf } = tooltipHelpers(page);
  const first = await centerOf(TAB, 0);
  await mouse.send('mouseMoved', first);
  await mouse.send('mousePressed', first);
  const end = await mouse.slide(first, 30, { held: true });
  assert.equal((await mouse.lifted(DRAGGABLES['header tab'].lifted)).length, 1);
  await mouse.slide(end, 200);
  await wait(400);
  assert.deepEqual(await mouse.lifted(DRAGGABLES['header tab'].lifted), []);
  assert.equal(await mouse.order(), '12345678');
}));

test('header tabs still answer to a menu, a drag, a click, a double-click and a middle-click', browserTest, () => withFixtureStrip(async (page) => {
  const mouse = pointer(page);
  const { centerOf } = tooltipHelpers(page);
  const tab = (index) => centerOf(TAB, index);
  const pressEscape = async () => {
    for (const type of ['keyDown', 'keyUp']) await page.client.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  };

  await mouse.openMenu(await tab(1));
  await pressEscape();
  await mouse.waitForMenu(false);

  await mouse.openMenu(await tab(1));
  await mouse.click(await tab(0));
  await mouse.waitForMenu(false);
  assert.equal(await mouse.order(), '12345678', 'closing on another tab moves nothing');

  await mouse.openMenu(await tab(0));
  // The first tab's menu covers the middle of the second one.
  const other = await tab(2);
  await mouse.send('mouseMoved', other);
  await mouse.click(other, { button: 'right' });
  const onlyOtherMenu = `document.querySelectorAll('[role=menu]').length === 1 && !!document.querySelectorAll('${TAB}')[2].querySelector('[role=tab][data-popup-open]')`;
  const menuDeadline = Date.now() + 5_000;
  while (Date.now() < menuDeadline && !(await page.evaluate(onlyOtherMenu))) await wait(20);
  assert.ok(await page.evaluate(onlyOtherMenu), 'the other menu replaces the first');
  await wait(150);
  const pick = await centerOf('[role=menuitem]', 0);
  await mouse.send('mouseMoved', pick);
  await mouse.click(pick);
  await mouse.waitForMenu(false);
  assert.equal(await page.evaluate('window.__picked'), 'ses_fixture_2', 'the menu acts on the tab clicked last');

  const first = await tab(0);
  await mouse.send('mouseMoved', first);
  await mouse.send('mousePressed', first);
  const dropped = await mouse.slide(first, (await tab(1)).x - first.x + 8, { held: true });
  await wait(100);
  await mouse.send('mouseReleased', dropped);
  await wait(400);
  assert.equal(await mouse.order(), '21345678', 'a drag reorders');

  await page.evaluate(`(() => {
    window.__clicks = [];
    const strip = document.querySelector('.session-tabs-scroll');
    for (const type of ['click', 'dblclick']) strip.addEventListener(type, () => window.__clicks.push(type));
  })()`);
  const third = await tab(2);
  await mouse.send('mouseMoved', third);
  await mouse.click(third);
  await mouse.click(third, { clickCount: 2 });
  assert.deepEqual(await page.evaluate('window.__clicks'), ['click', 'click', 'dblclick'], 'the drag swallows no later click');

  await mouse.click(third, { button: 'middle' });
  await wait(200);
  assert.equal(await mouse.order(), '2145678', 'a middle-click closes the tab');
}));

const POINTER_REST_MS = 700;

/** From one tab's start to the next one's, for tabs that are not open: how wide they are depends on how many there are. */
const tabPitch = (evaluate) => evaluate(`(() => {
  const [second, third] = [...document.querySelectorAll('.session-tab-slot')].slice(1).map((slot) => slot.getBoundingClientRect().left);
  return Math.round(third - second);
})()`);

test('tabs shrink before the strip scrolls and the open one keeps its width', browserTest, () => withFixtureStrip(async ({ evaluate }) => {
  const strip = () => evaluate(`(() => {
    const scroller = document.querySelector('.session-tabs-scroll');
    return { widths: [...scroller.querySelectorAll('.session-tab-slot')].map((slot) => Math.round(slot.getBoundingClientRect().width)), scrolls: scroller.hasAttribute('data-tabs-overflow') };
  })()`);
  const keep = async (count) => {
    await evaluate(`window.__resetTabs(${count})`);
    await wait(200);
  };
  await evaluate('window.__switchTo(2)');
  await wait(200);
  assert.deepEqual(await strip(), { widths: [96, 176, 96, 96, 96, 96, 96, 96], scrolls: true });

  await keep(2);
  assert.deepEqual(await strip(), { widths: [176, 176], scrolls: false }, 'tabs with room are full width');

  await keep(3);
  const { widths, scrolls } = await strip();
  assert.equal(scrolls, false, 'tabs that can still shrink do not scroll');
  assert.equal(widths[1], 176);
  assert.ok(widths[0] === widths[2] && widths[0] > 96 && widths[0] < 176, `the others share the room left: ${widths}`);
}));

const tooltipHelpers = ({ client, evaluate }) => {
  const visible = `[...document.querySelectorAll('[data-slot=tooltip-content]')]
    .filter((tip) => !tip.hasAttribute('data-ending-style') && getComputedStyle(tip).visibility !== 'hidden')
    .map((tip) => tip.textContent)`;
  return {
    tooltips: () => evaluate(visible),
    move: (x, y, buttons = 0) => client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: buttons ? 'left' : 'none', buttons, pointerType: 'mouse' }),
    centerOf: (selector, index) => evaluate(`(() => {
      const box = document.querySelectorAll(${JSON.stringify(selector)})[${index}].getBoundingClientRect();
      return { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2) };
    })()`),
    /** Scrolls without a pause, the way a trackpad does, and returns every tooltip shown once the content had moved. */
    scrollAndWatch: async (selector, { x, y, xDistance = 0, yDistance = 0 }) => {
      await evaluate(`(() => {
        const scroller = document.querySelector(${JSON.stringify(selector)});
        const at = () => scroller.scrollLeft + scroller.scrollTop;
        const start = at();
        window.__shown = new Set();
        window.__watching = true;
        let movedAt = null;
        const watch = () => {
          if (movedAt === null && at() !== start) movedAt = performance.now();
          // A busy machine scrolls far in one frame, so allow time and not distance for the tooltip to close.
          if (movedAt !== null && performance.now() - movedAt > 100) for (const tip of ${visible}) window.__shown.add(tip);
          if (window.__watching) requestAnimationFrame(watch);
        };
        watch();
      })()`);
      await client.send('Input.synthesizeScrollGesture', { x, y, xDistance, yDistance, speed: 300, gestureSourceType: 'mouse' });
      const shown = await evaluate('window.__watching = false, [...window.__shown]');
      const scrolled = await evaluate(`(() => { const scroller = document.querySelector(${JSON.stringify(selector)}); return scroller.scrollLeft + scroller.scrollTop; })()`);
      return { shown, scrolled };
    },
  };
};

/**
 * The browser reports the pointer leaving a tab only once a continuous scroll
 * ends, so the tooltip used to follow its tab out of the strip and over the
 * sidebar.
 */
test('a tab tooltip closes when its tab scrolls away and the next one waits for the pointer', browserTest, () => withFixtureStrip(async (page) => {
  const { tooltips, move, centerOf, scrollAndWatch } = tooltipHelpers(page);
  const { x, y } = await centerOf('[data-session-tab] [role=tab]', 1);
  await move(x - 4, y);
  await move(x, y);
  await wait(POINTER_REST_MS);
  assert.match((await tooltips()).join(), /^Session 2/, 'a resting pointer opens the tooltip');

  const { shown, scrolled } = await scrollAndWatch('.session-tabs-scroll', { x, y, xDistance: -400 });
  assert.ok(scrolled > 300, `the strip scrolled: ${scrolled}`);
  assert.deepEqual(shown, [], 'no tooltip rides along or flashes while the tabs scroll');

  await wait(POINTER_REST_MS);
  assert.deepEqual(await tooltips(), [], 'the tab that arrived under a still pointer opens nothing');

  await move(x + 4, y);
  await wait(POINTER_REST_MS);
  const [opened] = await tooltips();
  assert.match(opened ?? '', /^Session [3-8]/, 'moving the pointer opens the tooltip of the tab now under it');

  const neighbour = await page.evaluate(`document.elementFromPoint(${x + 4}, ${y}).closest('[data-session-tab]').nextElementSibling.getBoundingClientRect().left`);
  await move(Math.round(neighbour) + 60, y);
  await wait(150);
  const next = await tooltips();
  assert.equal(next.length, 1);
  assert.notEqual(next[0], opened, 'a neighbour still opens at once');
}));

test('a tab tooltip opened by keyboard focus survives the reveal scroll and hides with its tab', browserTest, () => withFixtureStrip(async (page) => {
  const { tooltips, move, scrollAndWatch } = tooltipHelpers(page);
  await move(700, 280);
  const strip = await page.evaluate(`(() => { const box = document.querySelector('.session-tabs-scroll').getBoundingClientRect(); return { x: Math.round(box.left + 200), y: Math.round(box.top + 14) }; })()`);
  await page.evaluate(`document.querySelectorAll('[data-session-tab] [role=tab]')[6].focus({ focusVisible: true })`);
  await wait(300);
  assert.ok(await page.evaluate(`document.querySelector('.session-tabs-scroll').scrollLeft`) > 0, 'focus scrolled the tab into view');
  assert.match((await tooltips()).join(), /^Session 7/);

  await scrollAndWatch('.session-tabs-scroll', { ...strip, xDistance: 1200 });
  await wait(200);
  assert.deepEqual(await tooltips(), [], 'the tooltip hides while its tab is out of view');

  await scrollAndWatch('.session-tabs-scroll', { ...strip, xDistance: -1200 });
  await wait(200);
  assert.match((await tooltips()).join(), /^Session 7/, 'and shows again with its tab');
}));

test('a long tab title wraps to four lines beside its shortcut and a short one keeps one line', browserTest, () => withFixtureStrip(async (page) => {
  const { move, centerOf } = tooltipHelpers(page);
  const measure = () => page.evaluate(`(() => {
    const tip = document.querySelector('[data-slot=tooltip-content]:not([data-ending-style])');
    const range = document.createRange();
    const text = document.createTreeWalker(tip, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (text.nextNode()) nodes.push(text.currentNode);
    range.selectNodeContents(nodes[nodes.length - 1]);
    const box = tip.getBoundingClientRect();
    const shortcut = range.getBoundingClientRect();
    return {
      width: tip.offsetWidth,
      height: tip.offsetHeight,
      shortcut: nodes[nodes.length - 1].textContent,
      shortcutLines: range.getClientRects().length,
      shortcutInside: shortcut.right <= box.right && shortcut.bottom <= box.bottom,
    };
  })()`);

  const short = await centerOf('[data-session-tab] [role=tab]', 1);
  await move(short.x - 4, short.y);
  await move(short.x, short.y);
  await wait(POINTER_REST_MS);
  const oneLine = await measure();
  assert.ok(oneLine.height < 36, `a short title takes one line: ${JSON.stringify(oneLine)}`);

  await move(short.x, 290);
  await page.evaluate(`document.querySelector('.session-tabs-scroll').scrollLeft = 10000`);
  await wait(POINTER_REST_MS);
  const long = await centerOf('[data-session-tab] [role=tab]', 7);
  await move(long.x - 4, long.y);
  await move(long.x, long.y);
  await wait(POINTER_REST_MS);
  const wrapped = await measure();
  assert.ok(wrapped.width <= 320, `the tooltip stays narrow: ${JSON.stringify(wrapped)}`);
  const lineHeight = oneLine.height - 10;
  assert.equal(Math.round((wrapped.height - 10) / lineHeight), 4, `the title takes four lines: ${JSON.stringify({ oneLine, wrapped })}`);
  assert.match(wrapped.shortcut, /8$/);
  assert.equal(wrapped.shortcutLines, 1);
  assert.ok(wrapped.shortcutInside, 'the shortcut is not cut off');
}));

test('a tab tooltip opens after a move made right after the scroll', browserTest, () => withFixtureStrip(async (page) => {
  const { tooltips, move, centerOf, scrollAndWatch } = tooltipHelpers(page);
  const { x, y } = await centerOf('[data-session-tab] [role=tab]', 1);
  await move(x - 4, y);
  await move(x, y);
  await wait(POINTER_REST_MS);
  await scrollAndWatch('.session-tabs-scroll', { x, y, xDistance: -await tabPitch(page.evaluate) });
  await move(x + 4, y);
  await wait(POINTER_REST_MS);
  assert.match((await tooltips()).join(), /^Session 3/);
}));

test('a tooltip without a delay opens once the pointer moves after a scroll, and not after a press', browserTest, () => withFixtureStrip(async (page) => {
  const { tooltips, move, centerOf, scrollAndWatch } = tooltipHelpers(page);
  const { x, y } = await centerOf('.fixture-instant-list button', 1);
  await move(x - 4, y);
  await move(x, y);
  await wait(200);
  assert.deepEqual(await tooltips(), ['Chip 2']);
  const { shown } = await scrollAndWatch('.fixture-instant-list', { x, y, yDistance: -80 });
  assert.deepEqual(shown, []);
  await wait(POINTER_REST_MS);
  assert.deepEqual(await tooltips(), []);
  await move(x + 4, y);
  await wait(200);
  assert.deepEqual(await tooltips(), ['Chip 4']);

  await scrollAndWatch('.fixture-instant-list', { x: x + 4, y, yDistance: -80 });
  await wait(POINTER_REST_MS);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await page.client.send('Input.dispatchMouseEvent', { type, x: x + 4, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: 'mouse' });
  }
  await move(x, y);
  await wait(200);
  assert.deepEqual(await tooltips(), [], 'a pressed button does not open its tooltip on the next move');
}));

test('a status chart value closes when its panel scrolls and returns with the pointer', browserTest, () => withFixtureStrip(async (page) => {
  const { tooltips, move, centerOf } = tooltipHelpers(page);
  const charts = '.fixture-charts svg[viewBox="0 0 100 16"]';
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline && !(await page.evaluate(`document.querySelectorAll('${charts}').length`))) await wait(50);
  assert.ok(await page.evaluate(`document.querySelectorAll('${charts}').length`), `the fixture draws its charts: ${await page.evaluate(`document.querySelector('.fixture-charts').textContent`)}`);
  const { x, y } = await centerOf(charts, 3);
  await move(x - 4, y);
  await move(x, y);
  await wait(200);
  assert.equal((await tooltips()).length, 1, 'the chart shows the value under the pointer');
  // The chart stays under the pointer, so only the scroll can close its value and no late mouseleave can.
  await page.evaluate(`document.querySelector('.fixture-charts').scrollTop = 5`);
  await wait(300);
  assert.deepEqual(await tooltips(), [], 'the scroll closes the value');
  await move(x + 4, y);
  await wait(200);
  assert.equal((await tooltips()).length, 1, 'moving on the chart shows its value again');
}));

const waitUntil = async (evaluate, expression, what) => {
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return;
    await wait(50);
  }
  assert.fail(`timed out waiting for ${what}`);
};

test('a waiting tab that is scrolled out of view shows a count on its side, which opens the nearest one', browserTest, () => withFixtureStrip(async ({ evaluate }) => {
  const alerts = () => evaluate(`Object.fromEntries([...document.querySelectorAll('[data-session-tab-alert]')].map((node) => [node.dataset.sessionTabAlert, node.textContent]))`);
  const tabLeft = (number) => evaluate(`Math.round(document.querySelector('[data-session-tab="ses_fixture_${number - 1}"]').getBoundingClientRect().left)`);
  const setScroll = async (left) => {
    await evaluate(`document.querySelector('.session-tabs-scroll').scrollLeft = ${left}`);
    await wait(150);
  };
  await evaluate('window.__openWithoutServer()');
  assert.deepEqual(await alerts(), {}, 'nothing waits, nothing shows');

  // Just past the second tab's middle, so the count that appears does not cover most of the third.
  await setScroll(Math.round(1.6 * await tabPitch(evaluate)) + TAB_FOOT_PX);
  const before = await tabLeft(3);
  await evaluate('window.__setWaiting([1, 2, 3, 8])');
  await wait(150);
  assert.deepEqual(await alerts(), { start: '2', end: '1' }, 'the waiting tab in view is not counted');
  assert.equal(await tabLeft(3), before, 'the tabs stay where they were when an alert appears before them');

  await evaluate('window.__setWaiting([3, 8])');
  await wait(150);
  assert.deepEqual(await alerts(), { end: '1' });
  assert.equal(await tabLeft(3), before, 'and when it goes');

  await setScroll(10_000);
  assert.deepEqual(await alerts(), { start: '1' }, 'scrolling a tab into view clears its side');

  await evaluate('window.__setWaiting([1, 3])');
  await wait(150);
  await evaluate(`document.querySelector('[data-session-tab-alert="start"]').click()`);
  await waitUntil(evaluate, 'window.__openNumber() === 3', 'the nearest waiting session to open');
  await wait(200);
  assert.deepEqual(await alerts(), { start: '1' }, 'the open session is not counted');
  const view = await evaluate(`(() => { const box = document.querySelector('.session-tabs-scroll').getBoundingClientRect(); return { left: box.left, right: box.right }; })()`);
  const opened = await tabLeft(3);
  assert.ok(opened >= view.left && opened < view.right, `the opened tab is in view: ${opened} in ${JSON.stringify(view)}`);
}));

test('a waiting tab is tinted until answered, and shakes once when its request arrives', browserTest, () => withFixtureStrip(async ({ client, evaluate }) => {
  const background = (number) => evaluate(`(() => { const style = getComputedStyle(document.querySelector('[data-session-tab="ses_fixture_${number - 1}"] [role=tab]')); return style.backgroundColor + ' ' + style.backgroundImage; })()`);
  const shaken = () => evaluate('window.__shaken.splice(0)');
  await evaluate('window.__openWithoutServer()');
  await evaluate(`(() => {
    window.__shaken = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const slot = this.matches('[role=tab]') && this.closest('[data-session-tab]');
      if (slot) window.__shaken.push(Number(slot.dataset.sessionTab.slice(-1)) + 1);
      return animate.apply(this, args);
    };
  })()`);
  const calm = await background(1);

  await evaluate('window.__loadWaiting([1])');
  await waitUntil(evaluate, `document.querySelector('[data-session-tab="ses_fixture_0"]').dataset.waiting === 'true'`, 'the loaded request to show');
  assert.notEqual(await background(1), calm);
  assert.deepEqual(await shaken(), [], 'a request that was there on load does not shake');

  await evaluate('window.__setWaiting([1, 2])');
  await wait(150);
  assert.deepEqual(await shaken(), [2], 'only the new one shakes');
  await evaluate('window.__setWaiting([1, 2])');
  await wait(150);
  assert.deepEqual(await shaken(), [], 'and only once');

  await evaluate('window.__setWaiting([2])');
  await wait(150);
  assert.equal(await background(1), calm, 'the tint goes with the request');

  await evaluate(`document.querySelector('[data-session-tab="ses_fixture_2"] [role=tab]').click()`);
  await waitUntil(evaluate, 'window.__openNumber() === 3', 'the third session to open');
  const open = await background(3);
  await evaluate('window.__setWaiting([2, 3])');
  await wait(150);
  assert.deepEqual(await shaken(), [], 'the open tab does not shake');
  assert.notEqual(await background(3), open, 'but it is tinted');

  await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await evaluate('window.__setWaiting([1, 2, 3])');
  await wait(150);
  assert.deepEqual(await shaken(), [], 'nothing shakes with reduced motion');
}));

test('tabs at the end of the strip stay put when a hidden request is answered', browserTest, () => withFixtureStrip(async ({ evaluate }) => {
  const lastLeft = () => evaluate(`Math.round(document.querySelector('[data-session-tab="ses_fixture_7"]').getBoundingClientRect().left)`);
  await evaluate('window.__setWaiting([1, 2])');
  await evaluate(`document.querySelector('.session-tabs-scroll').scrollLeft = 10000`);
  await wait(150);
  const before = await lastLeft();
  await evaluate('window.__setWaiting([1])');
  await wait(150);
  assert.equal(await lastLeft(), before, 'one of two answered');
  await evaluate('window.__setWaiting([])');
  await wait(150);
  assert.equal(await lastLeft(), before, 'the last one answered');
}));

test('a dragged tab stays under the pointer when a waiting tab scrolls out of view', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const mouse = pointer(page);
  // While the strip auto-scrolls, a dragged tab trails the pointer by a few pixels, so only where it settles counts.
  const settlesAt = (x, when) => waitUntil(evaluate, `(() => { const box = document.querySelector('[data-session-tab="ses_fixture_1"]').getBoundingClientRect(); return Math.abs((box.left + box.right) / 2 - ${x}) <= 2; })()`, `the dragged tab to be under the pointer ${when}`);
  await evaluate('window.__setWaiting([1])');
  const edge = await evaluate(`Math.round(document.querySelector('.session-tabs-scroll').getBoundingClientRect().right) - 8`);
  // The offset depended on when the alert appeared between two scroll steps, so one drag can miss it.
  for (let round = 1; round <= 6; round += 1) {
    await evaluate(`window.__resetTabs(), document.querySelector('.session-tabs-scroll').scrollLeft = 0`);
    await wait(400);
    const from = await tooltipHelpers(page).centerOf(TAB, 1);
    await mouse.send('mouseMoved', from);
    await mouse.send('mousePressed', from);
    const end = await mouse.slide(from, edge - from.x, { held: true });
    await waitUntil(evaluate, `(() => { const node = document.querySelector('.session-tabs-scroll'); return node.scrollLeft >= node.scrollWidth - node.clientWidth - 1; })()`, 'the strip to scroll to its end');
    assert.equal(await evaluate(`document.querySelectorAll('[data-session-tab-alert="start"]').length`), 1, 'the alert appears during the drag');
    await settlesAt(end.x, `at the edge, round ${round}`);
    const back = await mouse.slide(end, -200, { held: true });
    await settlesAt(back.x, `after moving back, round ${round}`);
    await mouse.send('mouseReleased', back);
  }
}));

test('the tab list finds a tab by name and reopens a closed one where it was', browserTest, () => withFixtureStrip(async (page) => {
  const { client, evaluate } = page;
  const press = async (key, code, text = '') => {
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: code, text });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: code });
  };
  const openList = async () => {
    await waitUntil(evaluate, `!document.querySelector('[data-slot="command-input"]')`, 'the previous list to be gone');
    await pointer(page).click(await tooltipHelpers(page).centerOf('button[aria-label="All tabs"]', 0));
    await waitUntil(evaluate, `document.activeElement?.matches('[data-slot="command-input"]')`, 'the search field to take focus');
  };
  const listed = () => evaluate(`Object.fromEntries([...document.querySelectorAll('[data-slot="command-group"]')].map((group) => [
    group.querySelector('[cmdk-group-heading]')?.textContent ?? 'Open',
    [...group.querySelectorAll('[data-slot="command-item"]')].map((item) => item.textContent.slice(0, 9)),
  ]))`);
  const names = (...numbers) => numbers.map((number) => `Session ${number}`);

  await evaluate('window.__openWithoutServer()');
  await pointer(page).click(await tooltipHelpers(page).centerOf(TAB, 2), { button: 'middle' });
  await evaluate('window.__setWaiting([6])');
  await openList();
  assert.deepEqual(await listed(), { Open: names(6, 1, 2, 4, 5, 7, 8), 'Recently closed': names(3) }, 'the tab that needs the user comes first');

  await client.send('Input.insertText', { text: 'session 7' });
  await waitUntil(evaluate, `document.querySelectorAll('[data-slot="command-item"]').length === 1`, 'the search to narrow the list');
  await press('Enter', 13, '\r');
  await waitUntil(evaluate, 'window.__openNumber() === 7', 'the found session to open');

  await openList();
  await client.send('Input.insertText', { text: 'session 3' });
  await waitUntil(evaluate, `document.querySelectorAll('[data-slot="command-item"]').length === 1`, 'the closed tab to be found');
  await press('Enter', 13, '\r');
  await waitUntil(evaluate, 'window.__openNumber() === 3', 'the closed session to reopen');
  assert.deepEqual(await evaluate('window.__tabNumbers()'), [1, 2, 3, 4, 5, 6, 7, 8]);

  await evaluate('window.__addProject(), window.__setRunning(5, Date.now() - 65_000)');
  await openList();
  const marks = await evaluate(`[...document.querySelectorAll('[data-slot="command-item"]')].flatMap((row) => {
    const mark = row.querySelector('[aria-label]:not(button)');
    return mark ? [{ row: row.textContent.slice(0, 9), label: mark.title, size: mark.querySelector('svg').getBoundingClientRect().width, gap: mark.nextElementSibling.getBoundingClientRect().left - mark.getBoundingClientRect().right }] : [];
  })`);
  assert.deepEqual(marks.map(({ row, label }) => [row, label]), [['Session 6', 'Permission required'], ['Session 5', 'Session active']], 'rows show the marks of their tabs');
  assert.ok(Math.abs(marks[0].size - marks[1].size) < 0.1 && marks.every(({ gap }) => gap > 0 && gap <= 8), `each mark is right beside its time: ${JSON.stringify(marks)}`);
  const [working] = await evaluate(`[...document.querySelectorAll('[data-slot="command-item"]')].filter((row) => row.querySelector('[data-session-activity-indicator="running"]')).map((row) => {
    const box = row.getBoundingClientRect();
    const timer = [...row.querySelectorAll('span')].find((span) => /^1m \\d+s$/.test(span.textContent) && !span.children.length)?.getBoundingClientRect();
    const [icon] = row.querySelectorAll('svg');
    return { iconFromStart: icon.getBoundingClientRect().left - box.left, timerFromEnd: timer && box.right - timer.right };
  })`);
  assert.ok(working.iconFromStart < 16 && working.timerFromEnd < 16, `a working row starts with its project and ends with a live timer: ${JSON.stringify(working)}`);
  assert.equal((await listed())['Recently closed'], undefined, 'a reopened tab leaves the closed ones');
  await press('Escape', 27);
  await waitUntil(evaluate, `!document.querySelector('[data-slot="command-input"]')`, 'Escape to close the list');
}));

const peekHelpers = (page) => {
  const { move, centerOf } = tooltipHelpers(page);
  const card = `document.querySelector('[data-session-tab-peek]:not([data-ending-style])')`;
  const shows = (text) => waitUntil(page.evaluate, `!!${card}?.textContent.includes(${JSON.stringify(text)})`, `the preview to show "${text}"`);
  return {
    card,
    shows,
    isOpen: () => page.evaluate(`!!${card}`),
    gone: () => waitUntil(page.evaluate, `!${card}`, 'the preview to close'),
    restOn: async (index) => {
      const at = await centerOf(TAB, index);
      await move(at.x - 4, at.y);
      await move(at.x, at.y);
      return at;
    },
    /** Moves in steps, since the card stays open only while the pointer travels toward it. */
    moveInto: async (from, selector, index = 0) => {
      const to = await centerOf(selector, index);
      for (let step = 1; step <= 8; step += 1) {
        await move(Math.round(from.x + ((to.x - from.x) * step) / 8), Math.round(from.y + ((to.y - from.y) * step) / 8));
        await wait(15);
      }
      return to;
    },
  };
};

test('resting on a tab previews its last messages, and a press, a drag or a scroll puts the preview away', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const mouse = pointer(page);
  const { tooltips, scrollAndWatch } = tooltipHelpers(page);
  const peek = peekHelpers(page);
  await evaluate(`window.__history = { 2: [['user', 'Old question'], ['assistant', 'Old answer'], ['user', 'Fix the totals'], ['assistant', 'The **totals** add up now.']], 3: 'fails' }`);
  await evaluate('window.__enablePeek()');

  await peek.restOn(1);
  await peek.shows('The totals add up now.');
  await peek.shows('Fix the totals');
  assert.equal(await evaluate(`${peek.card}.textContent.includes('Old')`), false, 'only the last exchange shows');
  assert.deepEqual(await tooltips(), [], 'the preview replaces the title tooltip');
  assert.equal(await evaluate('window.__openNumber()'), 0, 'looking does not open the session');

  const own = await peek.restOn(1);
  await mouse.send('mousePressed', own);
  await peek.gone();
  const end = await mouse.slide(own, 40, { held: true });
  await wait(POINTER_REST_MS);
  assert.equal((await mouse.lifted(DRAGGABLES['header tab'].lifted)).length, 1);
  assert.equal(await peek.isOpen(), false, 'no preview during a drag');
  await mouse.slide(end, -40, { held: true });
  await mouse.send('mouseReleased', own);
  await wait(400);

  await mouse.send('mouseMoved', EMPTY_SPOT);
  await peek.restOn(2);
  await waitUntil(evaluate, `!!${peek.card}?.querySelector('[role=status]')`, 'a failed load to say so');
  await mouse.send('mouseMoved', EMPTY_SPOT);
  await peek.gone();

  const second = await peek.restOn(1);
  await peek.shows('Fix the totals');
  await scrollAndWatch('.session-tabs-scroll', { ...second, xDistance: -400 });
  await peek.gone();
  await wait(POINTER_REST_MS);
  assert.equal(await peek.isOpen(), false, 'the tab that arrived under a still pointer opens nothing');
}));

test('a permission is answered from the preview without opening the session', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const mouse = pointer(page);
  const peek = peekHelpers(page);
  await evaluate(`window.__history = { 2: [['user', 'Clean up the project and then build it again. '.repeat(6)], ['assistant', 'I need to remove the old build first. '.repeat(12)]] }`);
  await evaluate(`window.__enablePeek(), window.__ask(2, ['rm -rf build'])`);
  await evaluate(`(() => {
    window.__loadingFrames = [];
    const watch = () => {
      const card = document.querySelector('[data-session-tab-peek]');
      if (card?.querySelector('[data-slot=skeleton]')) window.__loadingFrames.push(card.querySelectorAll('button').length);
      requestAnimationFrame(watch);
    };
    watch();
  })()`);
  const from = await peek.restOn(1);
  await peek.shows('rm -rf build');
  await wait(400);
  assert.deepEqual(await evaluate('[...new Set(window.__loadingFrames)]'), [0], 'no button shows while loading messages could still move it');
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('[data-session-tab-peek] button')].map((button) => button.textContent)`), ['Allow once', 'Deny']);
  const allow = await peek.moveInto(from, '[data-session-tab-peek] button', 0);
  await wait(POINTER_REST_MS);
  assert.ok(await peek.isOpen(), 'the preview stays while the pointer is on it');
  await mouse.click(allow);
  await waitUntil(evaluate, 'window.__replies.length === 1', 'the reply to be sent');
  const [[url, body]] = await evaluate('window.__replies');
  assert.match(url, /ses_fixture_1\/permission\/per_2/);
  assert.match(body, /once/);
  assert.equal(await evaluate('window.__openNumber()'), 0);
}));

test('the preview holds the messages above a request still, and follows them once it is answered', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const peek = peekHelpers(page);
  await evaluate(`window.__history = { 2: [['user', 'Go'], ['assistant', 'Short.']] }`);
  await evaluate(`window.__enablePeek(), window.__ask(2, ['rm -rf build'])`);
  await peek.restOn(1);
  await peek.shows('rm -rf build');
  await wait(300);
  assert.deepEqual(await evaluate('[...window.__retained]'), [2], 'the open preview keeps its history cached');
  const top = () => evaluate(`Math.round(document.querySelectorAll('[data-session-tab-peek] button')[0].getBoundingClientRect().top)`);
  const before = await top();
  await evaluate(`window.__reply(2, 'A much longer reply that arrives late. '.repeat(10))`);
  await wait(200);
  assert.equal(await top(), before);
  await evaluate('window.__ask(2, null)');
  await peek.shows('A much longer reply');
  await tooltipHelpers(page).move(30, 290);
  await peek.gone();
  await waitUntil(evaluate, 'window.__retained.size === 0', 'the closed preview to let its history go');
}));

test('the preview stays open over the gaps between tabs and over close buttons, and closes once the pointer leaves', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const mouse = pointer(page);
  const { move, tooltips, centerOf } = tooltipHelpers(page);
  const peek = peekHelpers(page);
  const shown = () => evaluate(`${peek.card}?.dataset.sessionTabPeek ?? null`);
  await evaluate(`document.documentElement.classList.add('desktop-runtime')`);
  await evaluate('window.__enablePeek()');
  const second = await peek.restOn(1);
  await waitUntil(evaluate, `!!${peek.card}`, 'the preview to open');

  const gap = await evaluate(`(() => {
    const [, tab, next] = document.querySelectorAll('${TAB}');
    return (tab.getBoundingClientRect().right + next.getBoundingClientRect().left) / 2;
  })()`);
  await move(gap, second.y);
  assert.equal(await evaluate(`document.elementFromPoint(${gap}, ${second.y}).closest('${TAB}')`), null, 'the pointer is between two tabs');
  await wait(1_000);
  assert.equal(await shown(), 'ses_fixture_1', 'resting between tabs keeps the preview');

  const close = await centerOf(`${TAB} button`, 2);
  await move(close.x + 1, close.y);
  await move(close.x, close.y);
  await wait(1_000);
  assert.equal(await shown(), 'ses_fixture_2', 'a close button previews its own tab');
  assert.deepEqual(await tooltips(), [], 'without a tooltip over the preview');

  await mouse.click(close);
  await peek.gone();
  assert.equal(await evaluate('window.__tabNumbers().length'), 7, 'the button still closes the tab');

  await mouse.send('mouseMoved', EMPTY_SPOT);
  const again = await peek.restOn(1);
  await waitUntil(evaluate, `!!${peek.card}`, 'the preview to open again');
  await move(gap, again.y);
  await wait(300);
  await mouse.send('mouseMoved', EMPTY_SPOT);
  await peek.gone();
  await peek.restOn(1);
  await waitUntil(evaluate, `!!${peek.card}`, 'the preview to open for a pointer that comes right back');
}));

test('the preview stays open when another session opens, unless its tab scrolls out of view', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const mouse = pointer(page);
  const { scrollAndWatch } = tooltipHelpers(page);
  const peek = peekHelpers(page);
  const shown = () => evaluate(`${peek.card}?.dataset.sessionTabPeek ?? null`);
  const scrolled = () => evaluate(`document.querySelector('.session-tabs-scroll').scrollLeft`);
  const openPreview = async () => {
    await mouse.send('mouseMoved', { x: 5, y: 295 });
    await peek.gone();
    await evaluate(`window.__switchTo(1), document.querySelector('.session-tabs-scroll').scrollLeft = 0`);
    await wait(200);
    const at = await peek.restOn(1);
    await waitUntil(evaluate, `!!${peek.card}`, 'the preview to open');
    await wait(300);
    return at;
  };
  await evaluate('window.__openWithoutServer(), window.__enablePeek()');

  const at = await openPreview();
  // The nearest tab past the strip's end, so the previewed one stays in view.
  await evaluate(`(() => {
    const end = document.querySelector('.session-tabs-scroll').getBoundingClientRect().right;
    window.__switchTo([...document.querySelectorAll('.session-tab-slot')].findIndex((slot) => slot.getBoundingClientRect().right > end) + 1);
  })()`);
  await wait(900);
  assert.ok(await scrolled() > 0, 'the strip scrolled to show the opened tab');
  assert.equal(await shown(), 'ses_fixture_1');
  await scrollAndWatch('.session-tabs-scroll', { ...at, xDistance: -100 });
  await peek.gone();

  await openPreview();
  await evaluate('window.__switchTo(2), window.__touchSessions(), window.__setRunning(2, Date.now())');
  await wait(900);
  assert.equal(await shown(), 'ses_fixture_1', 'opening the previewed session itself keeps it too');

  await openPreview();
  await evaluate('window.__switchTo(8)');
  await peek.gone();
}));

test('the preview names the project under the title, with the shortcut top right and the time after the state below', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const peek = peekHelpers(page);
  await evaluate('window.__addProject()');
  await evaluate(`window.__history = { 2: [['user', 'Fix the totals'], ['assistant', 'They add up now.']] }`);
  await evaluate('window.__enablePeek()');
  await peek.restOn(1);
  await peek.shows('They add up now.');
  await wait(300);
  const layout = await evaluate(`(() => {
    const card = ${peek.card};
    const box = (name) => card.querySelector('[data-peek=' + name + ']')?.getBoundingClientRect().toJSON() ?? null;
    return { card: card.getBoundingClientRect().toJSON(), title: box('title'), project: box('project'), shortcut: box('shortcut'), time: box('time'), state: card.querySelector('.home-card-state').getBoundingClientRect().toJSON() };
  })()`);
  const { card, title, project, shortcut, time, state } = layout;
  const inset = 17;
  assert.ok(title.top - card.top <= inset + 2, JSON.stringify(layout));
  assert.ok(project.top >= title.bottom - 1 && Math.abs(project.left - title.left) <= 1, `the project stands under the title: ${JSON.stringify(layout)}`);
  assert.ok(card.right - shortcut.right <= inset && shortcut.top < title.bottom, `the shortcut is top right: ${JSON.stringify(layout)}`);
  assert.ok(time.left > state.left && Math.abs(time.right - state.right) <= 1 && card.bottom - time.bottom <= inset, `the time ends the state at the bottom: ${JSON.stringify(layout)}`);
}));

test('a preview opens only on a tab the pointer moved on, and not on its close button', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const mouse = pointer(page);
  const { move, tooltips } = tooltipHelpers(page);
  const peek = peekHelpers(page);
  await evaluate('window.__enablePeek()');

  const second = await peek.restOn(1);
  await evaluate(`document.querySelector('.session-tabs-scroll').scrollLeft = ${await tabPitch(evaluate)}`);
  await wait(1_200);
  assert.equal(await peek.isOpen(), false, 'a tab that slid under the pointer before any preview opened');
  await move(second.x + 4, second.y);
  await waitUntil(evaluate, `${peek.card}?.dataset.sessionTabPeek === 'ses_fixture_2'`, 'a move to open the preview of the tab now there');

  await mouse.send('mouseMoved', EMPTY_SPOT);
  // A tab entered while the last preview still fades out opens its own at once, and an open preview stays over close buttons.
  await waitUntil(evaluate, `!document.querySelector('[data-session-tab-peek]')`, 'the preview to finish closing');
  const close = await tooltipHelpers(page).centerOf(`${TAB} button`, 2);
  // The button takes the pointer once its tab is hovered, so the pointer crosses the tab first, as a hand does.
  for (const x of [close.x + 24, close.x + 6, close.x + 4, close.x + 2, close.x]) {
    await move(x, close.y);
    await wait(20);
  }
  const under = await evaluate(`document.elementFromPoint(${close.x}, ${close.y})?.closest('button')?.getAttribute('aria-label') ?? null`);
  assert.equal(under, 'Close tab', 'the pointer is on the close button');
  await wait(POINTER_REST_MS);
  assert.equal(await evaluate(`${peek.card}?.dataset.sessionTabPeek ?? null`), null, 'the close button opens no preview');
  assert.match((await tooltips()).join(), /^Close tab/, 'only the button says what it does');

  await mouse.click(close);
  await wait(1_200);
  assert.equal(await evaluate('window.__tabNumbers().length'), 7);
  assert.equal(await peek.isOpen(), false, 'the neighbour now under a still pointer opens nothing');

  await mouse.send('mouseMoved', EMPTY_SPOT);
  const middle = await peek.restOn(1);
  await waitUntil(evaluate, `!!${peek.card}`, 'the preview to open');
  await mouse.click(middle, { button: 'middle' });
  await wait(1_200);
  assert.equal(await evaluate('window.__tabNumbers().length'), 6);
  assert.equal(await peek.isOpen(), false, 'nor after a middle-click close');

  await mouse.send('mouseMoved', EMPTY_SPOT);
  await mouse.send('mousePressed', EMPTY_SPOT);
  await mouse.send('mouseMoved', { x: middle.x - 4, y: middle.y }, { held: true });
  await mouse.send('mouseMoved', middle, { held: true });
  await wait(1_200);
  assert.equal(await peek.isOpen(), false, 'something dragged onto a tab opens nothing');
  await mouse.send('mouseReleased', middle);
}));

test('an open preview follows the pointer from tab to tab, at any speed', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const { move, centerOf } = tooltipHelpers(page);
  const peek = peekHelpers(page);
  await evaluate('window.__enablePeek()');
  const first = await peek.restOn(0);
  await waitUntil(evaluate, `!!${peek.card}`, 'the first preview');
  const third = await centerOf(TAB, 2);
  await evaluate(`(() => {
    window.__closedFrames = 0;
    const watch = () => { if (!${peek.card}) window.__closedFrames += 1; if (!window.__stopWatch) requestAnimationFrame(watch); };
    watch();
  })()`);
  const lost = [];
  for (const [step, pause] of [[4, 16], [12, 16], [40, 16], [4, 5]]) {
    for (const [from, to, tab] of [[first.x, third.x, 'ses_fixture_2'], [third.x, first.x, 'ses_fixture_0']]) {
      const sign = Math.sign(to - from);
      for (let x = from; (to - x) * sign > 0; x += step * sign) {
        await move(x, first.y);
        await wait(pause);
      }
      await move(to, first.y);
      await wait(200);
      const shown = await evaluate(`${peek.card}?.dataset.sessionTabPeek ?? null`);
      if (shown !== tab) lost.push({ step, pause, tab, shown });
    }
  }
  assert.deepEqual(lost, []);
  assert.equal(await evaluate('window.__stopWatch = true, window.__closedFrames'), 0, 'the preview never closes on the way');

}));

test('the preview closes after a typed answer is sent with the pointer elsewhere', browserTest, () => withFixtureStrip(async (page) => {
  const { client, evaluate } = page;
  const mouse = pointer(page);
  const peek = peekHelpers(page);
  await evaluate('window.__enablePeek(), window.__askQuestion(2)');
  const from = await peek.restOn(1);
  await peek.shows('Name');
  await wait(300);
  await mouse.click(await peek.moveInto(from, '[data-session-tab-peek] :is(textarea, input)'));
  await client.send('Input.insertText', { text: 'done' });
  await mouse.send('mouseMoved', { x: 30, y: 290 });
  await wait(POINTER_REST_MS);
  assert.ok(await peek.isOpen());

  const close = await tooltipHelpers(page).centerOf(`${TAB} button`, 0);
  await mouse.send('mouseMoved', { x: close.x + 40, y: close.y });
  await mouse.send('mouseMoved', close);
  await wait(POINTER_REST_MS);
  assert.ok(await peek.isOpen(), 'the close button of another tab does not end the typing');

  await mouse.send('mouseMoved', from);
  await evaluate('window.__settleForm(2)');
  await wait(200);
  await mouse.send('mouseMoved', { x: from.x + 6, y: from.y });
  await wait(POINTER_REST_MS);
  assert.ok(await peek.isOpen(), 'the preview stays while the pointer is on its own tab');
  await mouse.send('mouseMoved', { x: 40, y: 285 });
  await peek.gone();
}));

test('a half-typed answer keeps the preview open when the pointer slips off it', browserTest, () => withFixtureStrip(async (page) => {
  const { client, evaluate } = page;
  const mouse = pointer(page);
  const peek = peekHelpers(page);
  await evaluate('window.__enablePeek(), window.__askQuestion(2)');
  const from = await peek.restOn(1);
  await peek.shows('Name');
  const field = '[data-session-tab-peek] :is(textarea, input)';
  await waitUntil(evaluate, `!!document.querySelector('${field}')`, 'the answer field');
  await wait(300);
  await mouse.click(await peek.moveInto(from, field));
  await client.send('Input.insertText', { text: 'half' });
  await mouse.send('mouseMoved', { x: 30, y: 290 });
  await wait(POINTER_REST_MS);
  assert.equal(await evaluate(`document.querySelector('${field}')?.value`), 'half');
  for (const type of ['keyDown', 'keyUp']) await client.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await peek.gone();
}));

const showInSidebar = async ({ evaluate }) => {
  await evaluate('window.__showInSidebar()');
  await waitUntil(evaluate, `document.querySelectorAll('.fixture-sidebar ${TAB}').length === 8`, 'the tabs to list in the sidebar');
};

test('tabs in the sidebar are full rows that open, reorder downwards, close and scroll the open one into view', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const mouse = pointer(page);
  const { centerOf } = tooltipHelpers(page);
  await evaluate('window.__openWithoutServer()');
  await showInSidebar(page);
  const layout = await evaluate(`(() => {
    const boxes = [...document.querySelectorAll('${TAB}')].map((tab) => tab.getBoundingClientRect());
    return { lefts: new Set(boxes.map((box) => box.left)).size, width: boxes[0].width, below: boxes.every((box, index) => index === 0 || box.top >= boxes[index - 1].bottom) };
  })()`);
  assert.deepEqual([layout.lefts, layout.below], [1, true], 'the tabs stand under each other');
  assert.ok(layout.width > 170 && layout.width < 200, `a tab fills the sidebar: ${layout.width}`);

  const first = await centerOf(TAB, 0);
  const second = await centerOf(TAB, 1);
  await mouse.send('mouseMoved', first);
  await mouse.send('mousePressed', first);
  for (let step = 1; step <= 6; step += 1) {
    await mouse.send('mouseMoved', { x: first.x + step * 10, y: Math.round(first.y + ((second.y - first.y + 4) * step) / 6) }, { held: true });
    await wait(20);
  }
  assert.equal((await centerOf(TAB, 0)).x, first.x, 'a drag stays in the column');
  await mouse.send('mouseReleased', { x: first.x + 60, y: second.y + 4 });
  await wait(400);
  assert.equal(await mouse.order(), '21345678');

  await mouse.click(await centerOf(TAB, 2));
  await waitUntil(evaluate, 'window.__openNumber() === 3', 'the pressed tab to open');
  await mouse.click(await centerOf(TAB, 2), { button: 'middle' });
  await waitUntil(evaluate, `document.querySelectorAll('${TAB}').length === 7`, 'the middle-click to close the tab');
  assert.equal(await mouse.order(), '2145678');

  await evaluate(`document.querySelectorAll('${TAB}')[6].querySelector('[role=tab]').click()`);
  await waitUntil(evaluate, `(() => {
    const tab = document.querySelector('[data-active-session-tab][data-session-tab="ses_fixture_7"]')?.getBoundingClientRect();
    const list = document.querySelector('.fixture-sidebar').getBoundingClientRect();
    return !!tab && tab.top >= list.top && tab.bottom <= list.bottom;
  })()`, 'the open tab to scroll into view');
}));

test('the open tab in the sidebar turns amber while its session waits', browserTest, () => withFixtureStrip(async (page) => {
  const { evaluate } = page;
  const openTab = () => evaluate(`getComputedStyle(document.querySelector('[data-active-session-tab] [role=tab]')).backgroundColor`);
  await evaluate('window.__openWithoutServer(), window.__switchTo(2)');
  await showInSidebar(page);
  await waitUntil(evaluate, `document.adoptedStyleSheets.some((sheet) => sheet.cssRules.length > 0)`, 'the theme to set its own open-tab tone');
  const calm = await openTab();
  await evaluate('window.__setWaiting([2])');
  await wait(150);
  assert.notEqual(await openTab(), calm);
}));

test('a tab in the sidebar previews its session beside the list', browserTest, () => withFixtureStrip(async (page) => {
  const peek = peekHelpers(page);
  await page.evaluate(`window.__history = { 2: [['user', 'Fix the totals'], ['assistant', 'They add up now.']] }`);
  await page.evaluate('window.__enablePeek()');
  await showInSidebar(page);
  await peek.restOn(1);
  await peek.shows('They add up now.');
  await wait(300);
  const left = await page.evaluate(`${peek.card}.getBoundingClientRect().left`);
  assert.ok(left >= 185, `the card stands beside the list: ${left}`);
}));

test('a list button tooltip closes when its button scrolls away', browserTest, () => withFixtureStrip(async (page) => {
  const { tooltips, move, centerOf, scrollAndWatch } = tooltipHelpers(page);
  const { x, y } = await centerOf('.fixture-list button', 1);
  await move(x - 4, y);
  await move(x, y);
  await wait(POINTER_REST_MS);
  assert.deepEqual(await tooltips(), ['Row 2']);
  const { shown, scrolled } = await scrollAndWatch('.fixture-list', { x, y, yDistance: -180 });
  assert.ok(scrolled > 150, `the list scrolled: ${scrolled}`);
  assert.deepEqual(shown, []);
  await wait(POINTER_REST_MS);
  assert.deepEqual(await tooltips(), [], 'the button that arrived under a still pointer opens nothing');
  await move(x + 4, y);
  await wait(POINTER_REST_MS);
  assert.match((await tooltips()).join(), /^Row [5-8]$/, 'moving the pointer opens the tooltip of the button now under it');
}));
