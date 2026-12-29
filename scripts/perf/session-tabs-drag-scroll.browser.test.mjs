import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { CdpClient, createPageTarget, launchChrome, reservePort, resolveChrome, wait } from './cdp.mjs';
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
    import { ThemeSystemProvider } from '@/contexts/ThemeSystemContext';
    import { I18nProvider } from '@/lib/i18n';
    import { SyncRuntimeContext } from '@/sync/sync-runtime-context';
    import { useSessionTabsStore } from '@/stores/useSessionTabsStore';
    import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
    import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
    import { useSessionUIStore } from '@/sync/session-ui-store';
    import '@/index.css';

    const directory = '/fixture/project';
    const ids = Array.from({ length: 8 }, (_, index) => 'ses_fixture_' + index);
    useGlobalSessionsStore.setState({
      activeSessions: ids.map((id, index) => ({ id, title: 'Session ' + (index + 1) + (index === 7 ? ' with a title that is a whole question'.repeat(12) : ''), directory, time: { created: 1, updated: 1 } })),
      hasLoaded: true,
    });
    useSessionTabsStore.setState({ tabIds: ids, previewTabId: null, scope: 'global', sets: {} });
    window.__resetTabs = () => useSessionTabsStore.setState({ tabIds: ids });
    window.__setWaiting = (numbers) => useGlobalBlockingRequestsStore.setState({
      bySession: new Map(numbers.map((number) => [ids[number - 1], { directory, permissions: [{ id: 'per_' + number, sessionID: ids[number - 1], action: 'bash', resources: [] }], forms: [], pages: [] }])),
    });
    // The fixture has no server to admit a session, so a test that opens one lets it be selected directly.
    window.__openWithoutServer = () => useSessionUIStore.setState({ setCurrentSession: (id) => useSessionUIStore.setState({ currentSessionId: id }) });
    const numberOf = (id) => ids.indexOf(id) + 1;
    window.__tabNumbers = () => useSessionTabsStore.getState().tabIds.map(numberOf);
    window.__openNumber = () => numberOf(useSessionUIStore.getState().currentSessionId);

    const chartView = { rows: ids.map((_, index) => ({ kind: 'line', id: 'chart-' + index, label: 'CPU', content: { kind: 'chart', values: [10, 20, 30] } })) };
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => (String(input?.url ?? input).includes('/api/guests/monitor/service/request')
      ? Response.json({ status: 200, body: JSON.stringify(chartView) })
      : realFetch(input, init));
    const ignoreControls = () => {};
    const sectionScroller = React.createRef();

    createRoot(document.getElementById('root')).render(
      <I18nProvider>
        <ThemeSystemProvider>
          <TooltipProvider skipDelayDuration={150}>
            <SyncRuntimeContext.Provider value={{ runtimeKey: 'fixture' }}>
              <div className="app-region-drag" style={{ height: 40, width: 560, marginLeft: 220 }}>
                <SessionTabsStrip renderMenu={({ session, components: { Item } }) => <Item onClick={() => { window.__picked = session.id; }}>Pick</Item>}>active session</SessionTabsStrip>
              </div>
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
                    <SortableSidebarSection sectionId="pinned" rowKey="pinned" disabled={false} label="Pinned">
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
    browser = launchChrome({ chrome, port, profileDir: path.join(fixture.fixture, 'profile'), headless: true, extraArgs: ['--no-sandbox', '--disable-dev-shm-usage'] });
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
  assert.ok(Math.abs(settled.lastRight - settled.viewRight) <= 1, `the scroll range reaches the last tab's edge: ${settled.lastRight} against ${settled.viewRight}`);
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
const EMPTY_SPOT = { x: 440, y: 170 };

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
  const dropped = await mouse.slide(first, 190, { held: true });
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
  await scrollAndWatch('.session-tabs-scroll', { x, y, xDistance: -182 });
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

  await setScroll(400);
  const before = await tabLeft(4);
  await evaluate('window.__setWaiting([1, 2, 4, 8])');
  await wait(150);
  assert.deepEqual(await alerts(), { start: '2', end: '1' }, 'the waiting tab in view is not counted');
  assert.equal(await tabLeft(4), before, 'the tabs stay where they were when an alert appears before them');

  await evaluate('window.__setWaiting([4, 8])');
  await wait(150);
  assert.deepEqual(await alerts(), { end: '1' });
  assert.equal(await tabLeft(4), before, 'and when it goes');

  await setScroll(10_000);
  assert.deepEqual(await alerts(), { start: '1' }, 'scrolling a tab into view clears its side');

  await evaluate('window.__setWaiting([1, 2])');
  await wait(150);
  await evaluate(`document.querySelector('[data-session-tab-alert="start"]').click()`);
  await waitUntil(evaluate, 'window.__openNumber() === 2', 'the nearest waiting session to open');
  await wait(200);
  assert.deepEqual(await alerts(), { start: '1' }, 'the open session is not counted');
  const view = await evaluate(`(() => { const box = document.querySelector('.session-tabs-scroll').getBoundingClientRect(); return { left: box.left, right: box.right }; })()`);
  const opened = await tabLeft(2);
  assert.ok(opened >= view.left && opened < view.right, `the opened tab is in view: ${opened} in ${JSON.stringify(view)}`);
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
    group.querySelector('[cmdk-group-heading]').textContent,
    [...group.querySelectorAll('[data-slot="command-item"]')].map((item) => item.textContent.slice(0, 9)),
  ]))`);
  const names = (...numbers) => numbers.map((number) => `Session ${number}`);

  await evaluate('window.__openWithoutServer()');
  await pointer(page).click(await tooltipHelpers(page).centerOf(TAB, 2), { button: 'middle' });
  await evaluate('window.__setWaiting([6])');
  await openList();
  assert.deepEqual(await listed(), { 'Needs you': names(6), Quiet: names(1, 2, 4, 5, 7, 8), 'Recently closed': names(3) });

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

  await openList();
  assert.equal((await listed())['Recently closed'], undefined, 'a reopened tab leaves the closed ones');
  await press('Escape', 27);
  await waitUntil(evaluate, `!document.querySelector('[data-slot="command-input"]')`, 'Escape to close the list');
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
