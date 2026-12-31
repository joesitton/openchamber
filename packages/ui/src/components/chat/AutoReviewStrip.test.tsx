import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { I18nProvider } from '@/lib/i18n';
import { getRuntimeKey } from '@/lib/runtime-switch';
import { useAutoReviewStore, type AutoReviewRun } from '@/stores/useAutoReviewStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { applyGlobalSessionStatusEvents, useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { sessionWorkMotion, WORK_MOTIONS } from '@/sync/session-work-motion';
import { AutoReviewStrip } from './AutoReviewStrip';
import { ChatColumnSessionContext } from './chatColumnSession';

const DIRECTORY = '/repo';
const animatedBefore = useSessionDisplayStore.getState().animatedActivityIndicators;
let happyWindow: Window;
let previous: Array<readonly [string, PropertyDescriptor | undefined]>;
let root: Root;
let container: HTMLElement;
let revision = 0;

beforeEach(() => {
  happyWindow = new Window({ url: 'http://localhost' });
  const globals = {
    window: happyWindow, document: happyWindow.document, navigator: happyWindow.navigator, Node: happyWindow.Node,
    Element: happyWindow.Element, HTMLElement: happyWindow.HTMLElement, SVGElement: happyWindow.SVGElement, IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.keys(globals).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  useSessionDisplayStore.setState({ animatedActivityIndicators: true });
});

afterEach(async () => {
  await act(async () => root.unmount());
  useAutoReviewStore.getState().resetForRuntimeSwitch();
  useSessionDisplayStore.setState({ animatedActivityIndicators: animatedBefore });
  await happyWindow.happyDOM.abort();
  for (const [name, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

const setBusy = (sessionID: string, busy: boolean) => applyGlobalSessionStatusEvents(DIRECTORY, [
  { type: 'session.status', properties: { sessionID, status: { type: busy ? 'busy' : 'idle' } } },
]);
const motionOf = (sessionID: string) => sessionWorkMotion(useGlobalSessionStatusStore.getState().activeSessionIds, sessionID);

const show = async (originalSessionID: string, reviewSessionID: string, step: AutoReviewRun['step']) => {
  const run: AutoReviewRun = { originalSessionID, reviewSessionID, directory: DIRECTORY, status: 'running', step, round: 1, maxRounds: 3, startedAt: 1, updatedAt: 1 };
  revision += 1;
  await act(async () => useAutoReviewStore.getState().applyUpdate({ revision, originalSessionID, directory: DIRECTORY, run }, getRuntimeKey()));
  await act(async () => root.render(
    <I18nProvider><TooltipProvider>
      <ChatColumnSessionContext.Provider value={{ sessionId: originalSessionID, directory: DIRECTORY }}><AutoReviewStrip /></ChatColumnSessionContext.Provider>
    </TooltipProvider></I18nProvider>,
  ));
  return container.querySelector<HTMLElement>('[data-working-mark]')?.dataset.workingMark;
};

test('the running strip moves like the session whose turn it is', async () => {
  // Each pair must differ, or following the wrong session would look right.
  let pair = 0;
  const differingPair = () => {
    for (;;) {
      pair += 1;
      const ids = [`ses_original_${pair}`, `ses_review_${pair}`] as const;
      ids.forEach((id) => setBusy(id, true));
      if (motionOf(ids[0]) !== motionOf(ids[1])) return ids;
      if (pair > WORK_MOTIONS.length * 100) throw new Error('No two sessions got different motions');
    }
  };
  const [original, review] = differingPair();
  expect(await show(original, review, 'review')).toBe(motionOf(review));
  expect(await show(original, review, 'implement')).toBe(motionOf(original));
  for (let done = 1; done <= pair; done += 1) {
    setBusy(`ses_original_${done}`, false);
    setBusy(`ses_review_${done}`, false);
  }
});
