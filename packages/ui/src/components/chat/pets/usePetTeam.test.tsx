import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

import type { FormRequest, Message, Part, Session } from '@/lib/opencode/model';
import type { State } from '@/sync/types';
import type { ClipRequest } from './player/clipProtocol';
import type { PetStages } from './usePetTeam';

const directory = '/pet-test';
const lead: Session = { id: 'lead', projectID: 'project', directory, title: 'Lead', cost: 0, tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, time: { created: 1, updated: 1 } };
const otherLead: Session = { ...lead, id: 'other', title: 'Other' };
const agent: Session = { ...lead, id: 'agent', parentID: lead.id, title: 'Agent' };
const otherAgent: Session = { ...agent, id: 'other-agent', parentID: otherLead.id };
const helper: Session = { ...agent, id: 'helper', parentID: agent.id, title: 'Helper' };
const prompt = (id: string): Message => ({ id, sessionID: lead.id, role: 'user', time: { created: 1 } });
const member = { name: 'api', agent: 'general', session: agent.id, task: null, retired: false, waitsFor: [] };
const swarm = () => Response.json({ team: { run: lead.id, members: [member] } });
const noSwarm = () => Response.json({ team: null });

const descriptors = new Map<string, PropertyDescriptor | undefined>();
let win: Window;
let root: Root;
let fetchSpy: ReturnType<typeof spyOn>;
let answer: (runId: string) => Promise<Response>;
let pending: ((response: Response) => void)[] = [];
let clipRequests: ClipRequest[] = [];
class WorkerThatNeverAnswers extends EventTarget {
  postMessage(request: ClipRequest) { clipRequests.push(request); }
}
let modules: Awaited<ReturnType<typeof load>>;
let team: ReturnType<typeof modules.usePetTeam>;

const load = async () => ({
  ...await import('react-dom/client'),
  ...await import('./usePetTeam'),
  ...await import('./PetBubble'),
  ...await import('./PetRequest'),
  ...await import('./FinishedAgents'),
  ...await import('./OwnPets'),
  ...await import('@/hooks/useOwnPetState'),
  ScrollToBottomButton: (await import('@/components/chat/components/ScrollToBottomButton')).default,
  ...await import('@/components/chat/chatColumnSession'),
  ...await import('@/stores/useUIStore'),
  ...await import('@/components/chat/markdownRendererLoader'),
  ...await import('@/lib/opencode/client'),
  ...await import('@/lib/runtime-auth-expiry'),
  ...await import('@/components/connection/connectionRecovery'),
  ...await import('@/stores/useConfigStore'),
  ...await import('@/lib/i18n'),
  ...await import('@/contexts/theme-system-context'),
  ...await import('@/lib/theme/themes'),
  ...await import('@/sync/sync-context'),
  ...await import('@/sync/sync-refs'),
  ...await import('@/sync/global-session-status'),
  ...await import('@/sync/global-blocking-requests'),
  ...await import('@/stores/useGlobalSessionsStore'),
});

beforeAll(async () => {
  win = new Window({ url: 'http://localhost/' });
  const domClasses = Object.fromEntries(Object.getOwnPropertyNames(win)
    .filter((name) => /^(?:HTML\w*|SVG\w*)Element$|^\w*Event$|^(?:Element|Node|Document|DocumentFragment|ShadowRoot|Range|Selection|Text|Comment|NodeFilter|DOMParser|DOMMatrix|DOMRect|CSSStyleSheet)$/.test(name))
    .map((name) => [name, Object.getOwnPropertyDescriptor(win, name)?.value]));
  const globals = {
    ...domClasses, Worker: WorkerThatNeverAnswers, window: win, document: win.document, navigator: win.navigator, localStorage: win.localStorage,
    customElements: win.customElements, MutationObserver: win.MutationObserver, ResizeObserver: win.ResizeObserver, getComputedStyle: win.getComputedStyle.bind(win),
    requestAnimationFrame: win.requestAnimationFrame.bind(win), cancelAnimationFrame: win.cancelAnimationFrame.bind(win), IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of Object.entries(globals)) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  modules = await load();
});

afterAll(async () => {
  await win.happyDOM.close();
  for (const [name, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

const Team = ({ sessionId, kept, limit }: { sessionId: string; kept: React.RefObject<PetStages>; limit: number }) => {
  team = modules.usePetTeam(sessionId, directory, kept, limit);
  return null;
};

const Slot = ({ sessionId, shown, limit = 6 }: { sessionId: string; shown: boolean; limit?: number }) => {
  const kept = React.useRef<PetStages>(modules.NO_STAGES);
  return shown ? <Team sessionId={sessionId} kept={kept} limit={limit} /> : null;
};

type SessionRef = { id: string; directory: string };
type OwnProps = Omit<React.ComponentProps<typeof modules.OwnPets>, 'main' | 'gesture' | 'isNamed' | 'keptSpot' | 'hands'> & { main: SessionRef; onHold?: (isHeld: boolean) => void };
const ignore = () => undefined;
const Own = ({ main, onHold = ignore, ...props }: OwnProps) => {
  const state = modules.useOwnPetState(main.id, main.directory, false);
  const keptSpot = React.useRef(0);
  return <div className="chat-input-column"><modules.OwnPets {...props} main={{ ...main, state }} gesture={null} isNamed={false} keptSpot={keptSpot} hands={{ act: null, onThrow: ignore, onHold }} /></div>;
};

const sdk = OpenCode.make({ baseUrl: 'http://pets.test', fetch: () => new Promise<Response>(() => undefined) });
const render = async (content: React.ReactNode) => {
  const { SyncProvider, I18nProvider, ThemeSystemContext } = modules;
  // SAFETY: the agent colours read only `currentTheme`.
  const theme = { currentTheme: modules.getDefaultTheme(false) } as React.ContextType<typeof ThemeSystemContext>;
  await act(async () => root.render(<SyncProvider sdk={sdk} directory={directory}><I18nProvider><ThemeSystemContext.Provider value={theme}>{content}</ThemeSystemContext.Provider></I18nProvider></SyncProvider>));
};
const publish = async (patch: Partial<State>) => {
  await act(async () => modules.getSyncChildStores().getChild(directory)?.setState(patch));
};
const outcome = async (value: 'completed' | 'failed') => {
  await publish({ session_status: { agent: { type: 'idle' } } });
  await act(async () => modules.useGlobalSessionStatusStore.setState({ observedById: new Map([['agent', { directory, outcome: value }]]) }));
};
const states = () => team.pets.map(({ id, state }) => [id, state]);
const listed = () => team.finished.map(({ id, ending }) => [id, ending]);

beforeEach(async () => {
  pending = [];
  answer = async () => noSwarm();
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : String(input), 'http://localhost');
    if (url.pathname === '/api/config/mcp') return Promise.resolve(Response.json([]));
    return url.pathname.startsWith('/api/swarm-team/') ? answer(url.pathname.split('/').at(-1) ?? '') : Promise.resolve(Response.json({}));
  });
  modules.useGlobalSessionStatusStore.setState({ observedById: new Map(), statusById: new Map(), activeSessionIds: new Set() });
  modules.resetGlobalBlockingRequests();
  modules.useGlobalSessionsStore.getState().applySnapshot([], []);
  const host = document.createElement('div');
  document.body.append(host);
  root = modules.createRoot(host);
  await render(null);
  await publish({ session: [lead, otherLead, agent, otherAgent], session_status: { agent: { type: 'busy' } }, sessionStatusReady: true, message: { lead: [prompt('p1')] } });
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
  fetchSpy.mockRestore();
  document.body.replaceChildren();
});

test('a failed pet is still there after the row unmounts, until the next prompt', async () => {
  await render(<Slot sessionId="lead" shown />);
  expect(states()).toEqual([['agent', 'think']]);
  await outcome('failed');
  await render(<Slot sessionId="lead" shown={false} />);
  await render(<Slot sessionId="lead" shown />);
  expect(states()).toEqual([['agent', 'failed']]);
  expect(team.pets[0].promptedSinceFailure).toBe(false);

  await render(<Slot sessionId="lead" shown={false} />);
  await publish({ message: { lead: [prompt('p1'), prompt('p2')] } });
  await render(<Slot sessionId="lead" shown />);
  expect(team.pets[0].promptedSinceFailure).toBe(true);
});

test('a resting swarm member never shows as done while its swarm is being read again', async () => {
  answer = async (runId) => (runId === lead.id ? swarm() : noSwarm());
  await render(<Slot sessionId="lead" shown />);
  await outcome('completed');
  expect(states()).toEqual([['agent', 'idle']]);

  answer = () => new Promise((resolve) => pending.push(resolve));
  await render(<Slot sessionId="lead" shown={false} />);
  await render(<Slot sessionId="lead" shown />);
  expect(states()).toEqual([]);
  await act(async () => pending[0](swarm()));
  expect(states()).toEqual([['agent', 'idle']]);
});

test('the agent whose chat is open leaves the row and keeps its look', async () => {
  const sibling: Session = { ...agent, id: 'sibling', time: { created: 2, updated: 2 } };
  await publish({ session: [lead, agent, sibling], session_status: { agent: { type: 'busy' }, sibling: { type: 'busy' } } });
  await render(<Slot sessionId="lead" shown />);
  expect(states()).toEqual([['sibling', 'think'], ['agent', 'think']]);
  expect(team.ownLook).toBeNull();
  const { look } = team.pets[1];

  await render(<Slot sessionId="agent" shown />);
  expect(states()).toEqual([['sibling', 'think']]);
  expect(team.root.id).toBe(lead.id);
  expect(team.ownLook).toEqual(look);

  const ended = { ...agent, outcome: 'succeeded' as const };
  await publish({ session: [lead, ended, { ...sibling, outcome: 'succeeded' }], session_status: { agent: { type: 'idle' }, sibling: { type: 'idle' } } });
  await act(async () => team.dismiss('sibling'));
  expect(listed()).toEqual([['sibling', 'succeeded']]);
});

test("a subagent's own subagent has a look in its chat, never the main agent's animal", async () => {
  await publish({ session: [lead, agent, helper], session_status: { agent: { type: 'busy' }, helper: { type: 'busy' } } });
  await render(<Slot sessionId="helper" shown />);
  expect(team.root.id).toBe(lead.id);
  expect(states()).toEqual([['agent', 'think']]);
  if (!team.ownLook) throw new Error('Expected a look for the open subagent');
  expect(team.ownLook.kind).not.toBe(modules.useUIStore.getState().mainPetKind);
});

test("the chat's own agent shows requests, retries, failures and new work", async () => {
  const main = { id: lead.id, directory };
  const label = () => document.querySelector('[data-own-pet-state]')?.getAttribute('aria-label');
  const isStill = () => document.querySelector('[data-own-pet-state] [data-still]') !== null;
  await render(<Own session={main} main={main} look={null} chat={null} size="medium" tight={undefined} />);
  expect([label(), isStill()]).toEqual(['Lead, Idle', true]);

  await publish({ session_status: { lead: { type: 'busy' } }, permission: { lead: [{ id: 'perm', sessionID: lead.id, action: 'read', resources: ['a.ts'] }] } });
  expect([label(), isStill()]).toEqual(['Lead, Needs you', false]);
  await publish({ permission: {}, session_status: { lead: { type: 'retry', attempt: 2, next: Date.now() + 60_000, message: 'Too many requests.' } } });
  expect(label()).toBe('Lead, Retrying');
  await publish({ session: [{ ...lead, outcome: 'failed' }], session_status: { lead: { type: 'idle' } } });
  expect([label(), isStill()]).toEqual(['Lead, Failed', true]);
  await publish({ session_status: { lead: { type: 'busy' } } });
  expect([label(), isStill()]).toEqual(['Lead, Working', false]);
});

test("switching chats never shows the previous agent's tool", async () => {
  const step = (sessionID: string): Message => ({ id: `${sessionID}-step`, sessionID, role: 'assistant', agent: 'build', providerID: 'test', modelID: 'test', time: { created: 2 } });
  const shownState = () => document.querySelector<HTMLElement>('[data-own-pet-state]')?.dataset.ownPetState;
  const show = (id: string) => render(<Own session={{ id, directory }} main={{ id, directory }} look={null} chat={null} size="medium" tight={undefined} />);
  await publish({
    session_status: { lead: { type: 'busy' }, other: { type: 'busy' } },
    message: { lead: [step('lead')], other: [step('other')] },
    part: { 'lead-step': [{ id: 'call', callID: 'call', sessionID: 'lead', messageID: 'lead-step', type: 'tool', tool: 'edit', state: { status: 'running', input: {}, time: { start: 2 } } }] },
  });
  await show('lead');
  expect(shownState()).toBe('edit');
  await show('other');
  expect(shownState()).toBe('think');
});

const withDrawnPets = async (run: (orders: () => string[]) => Promise<void>) => {
  clipRequests = [];
  const width = Object.getOwnPropertyDescriptor(win.HTMLElement.prototype, 'offsetWidth');
  Object.defineProperty(win.HTMLElement.prototype, 'offsetWidth', { get: () => 36, configurable: true });
  try {
    await run(() => clipRequests.flatMap((request) => (request.type === 'draw' ? [`${request.order.clip}${request.order.still ? ' still' : ''}`] : [])));
  } finally {
    await render(null);
    if (width) Object.defineProperty(win.HTMLElement.prototype, 'offsetWidth', width);
  }
};

test("switching chats moves the main agent's pet to the new state instead of drawing a new one", () => withDrawnPets(async (orders) => {
  const drawing = () => document.querySelector<HTMLElement>('[data-own-pet-state] [data-pet-id]');
  const show = (id: string) => render(<Own session={{ id, directory }} main={{ id, directory }} look={null} chat={null} size="medium" tight={undefined} />);
  await publish({ session: [lead, { ...otherLead, outcome: 'failed' }, agent], session_status: { lead: { type: 'busy' }, other: { type: 'idle' } } });
  await show('lead');
  const first = drawing();
  await show('other');
  expect(drawing()).toBe(first);
  expect(first?.dataset.petId).toBe('other');
  expect(orders().at(-1)).toBe('failed still');
}));

test('work that can move to the background always has one button, also while the pet still shows the call before', async () => {
  const step: Message = { id: 'step', sessionID: lead.id, role: 'assistant', agent: 'build', providerID: 'test', modelID: 'test', time: { created: 2 } };
  const main = { id: lead.id, directory };
  const runs = (tool: string) => publish({
    session_status: { lead: { type: 'busy' } },
    message: { lead: [step] },
    part: { step: [{ id: tool, callID: tool, sessionID: lead.id, messageID: step.id, type: 'tool', tool, state: { status: 'running', input: {}, time: { start: 2 } } }] },
  });
  const { ChatColumnSessionContext, ScrollToBottomButton } = modules;
  const Riders = () => {
    const [isHeld, setHeld] = React.useState(false);
    return (
      <ChatColumnSessionContext.Provider value={{ sessionId: lead.id, directory }}>
        <ScrollToBottomButton visible={false} working isOnHeldLaptop={isHeld} onClick={() => undefined} />
        <Own session={main} main={main} look={null} chat={null} size="medium" tight={undefined} onHold={setHeld} />
      </ChatColumnSessionContext.Provider>
    );
  };
  const buttons = () => [...document.querySelectorAll('button[aria-label^="Move to background"]')].map((button) => (button.closest('.oc-held-laptop') ? 'laptop' : 'circle'));
  const pass = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
  jest.useFakeTimers();
  await runs('read');
  await render(<Riders />);
  expect(buttons()).toEqual([]);
  await pass(500);
  await runs('shell');
  expect(buttons()).toEqual(['circle']);
  await pass(3_000);
  expect(buttons()).toEqual(['laptop']);
  await runs('subagent');
  expect(buttons()).toEqual(['laptop']);
  await pass(3_000);
  expect(buttons()).toEqual(['circle']);
});

test("a command moved to the background takes the main agent's laptop with it at once", async () => {
  const shownState = () => document.querySelector<HTMLElement>('[data-own-pet-state]')?.dataset.ownPetState;
  const step: Message = { id: 'step', sessionID: lead.id, role: 'assistant', agent: 'build', providerID: 'test', modelID: 'test', time: { created: 2 } };
  const call = { id: 'call', callID: 'call', sessionID: lead.id, messageID: step.id, type: 'tool', tool: 'shell' } as const;
  const main = { id: lead.id, directory };
  jest.useFakeTimers();
  await publish({
    session_status: { lead: { type: 'busy' } },
    message: { lead: [step] },
    part: { step: [{ ...call, state: { status: 'running', input: {}, time: { start: 2 } } }] },
  });
  const { ChatColumnSessionContext, opencodeClient } = modules;
  const heldLaptop = () => document.querySelector<HTMLElement>('.oc-held-laptop button');
  const moved = spyOn(opencodeClient, 'backgroundSessionWork').mockResolvedValue(undefined);
  try {
    await render(
      <ChatColumnSessionContext.Provider value={{ sessionId: main.id, directory }}>
        <Own session={main} main={main} look={null} chat={null} size="medium" tight={undefined} />
      </ChatColumnSessionContext.Provider>,
    );
    expect(shownState()).toBe('term');
    await act(async () => heldLaptop()?.click());
    expect(moved.mock.calls).toEqual([[main.id, directory]]);
    expect(document.querySelector('[data-pet-picker]')).toBeNull();
    await publish({ part: { step: [{ ...call, state: { status: 'completed', input: {}, output: '', metadata: { status: 'running', shellID: 'sh_1' }, time: { start: 2, end: 3 } } }] } });
    expect(heldLaptop()).toBeNull();
    await act(async () => { jest.advanceTimersByTime(1); });
    expect(shownState()).toBe('think');
  } finally {
    moved.mockRestore();
  }
});

test('starting a subagent gives babies to a subagent, never to the main agent', () => withDrawnPets(async (orders) => {
  const shownStates = () => [...document.querySelectorAll<HTMLElement>('[data-own-pet-state]')].map((pet) => pet.dataset.ownPetState);
  const step = (sessionID: string): Message => ({ id: `${sessionID}-step`, sessionID, role: 'assistant', agent: 'build', providerID: 'test', modelID: 'test', time: { created: 2 } });
  const call = (sessionID: string): Part => ({ id: `${sessionID}-call`, callID: `${sessionID}-call`, sessionID, messageID: `${sessionID}-step`, type: 'tool', tool: 'subagent', state: { status: 'running', input: {}, time: { start: 2 } } });
  await publish({
    session: [lead, agent],
    session_status: { lead: { type: 'busy' }, agent: { type: 'busy' } },
    message: { lead: [step('lead')], agent: [step('agent')] },
    part: { 'lead-step': [call('lead')], 'agent-step': [call('agent')] },
  });
  await render(<Own session={{ id: agent.id, directory }} main={{ id: lead.id, directory }} look={{ kind: 'cat', coat: 0, hasHat: false }} chat={null} size="medium" tight={undefined} />);
  expect(shownStates()).toEqual(['think', 'kids']);
  expect(orders()).toContain('helpers1');
  expect(orders()).not.toContain('helpers2');
}));

test('babies count the direct subagents that still work, also through their own', () => {
  const parents = new Map([['a', 'top'], ['b', 'top'], ['a1', 'a'], ['a2', 'a'], ['x', 'elsewhere']]);
  const count = (...active: string[]) => modules.countActiveSubagents('top', new Set(active), (id) => parents.get(id));
  expect([count(), count('top', 'x'), count('a1', 'a2'), count('a', 'a1', 'b')]).toEqual([0, 0, 1, 2]);
});

test("an open subagent answers for its helpers, the main agent does not", async () => {
  const { useGlobalBlockingRequestsStore, useGlobalSessionStatusStore } = modules;
  const labels = () => [...document.querySelectorAll('[data-own-pet-state]')].map((pet) => pet.getAttribute('aria-label'));
  await publish({ session: [lead, agent, helper], session_status: { agent: { type: 'idle' }, helper: { type: 'busy' } } });
  await act(async () => {
    modules.useGlobalSessionsStore.getState().applySnapshot([lead, agent, helper], []);
    useGlobalSessionStatusStore.setState({ activeSessionIds: new Set([helper.id]) });
  });
  await render(<Own session={{ id: agent.id, directory }} main={{ id: lead.id, directory }} look={{ kind: 'cat', coat: 0, hasHat: false }} chat={null} size="medium" tight={undefined} />);
  expect(labels()).toEqual(['Return to: Lead, Idle', 'Agent, Working']);

  await act(async () => useGlobalBlockingRequestsStore.setState({ bySession: new Map([[helper.id, {
    directory, permissions: [{ id: 'perm', sessionID: helper.id, action: 'read', resources: ['a.ts'] }], forms: [], pages: [],
  }]]) }));
  expect(labels()).toEqual(['Return to: Lead, Idle', 'Agent, Needs you']);
});

test("picking a pet in the main chat changes the main agent's look and keeps it from the team", async () => {
  const { useUIStore } = modules;
  const { mainPetKind, mainPetCoat, petSet } = useUIStore.getState();
  const main = { id: lead.id, directory };
  const click = (label: string) => act(async () => {
    const button = [...document.querySelectorAll('button')].find((candidate) => candidate.getAttribute('aria-label') === label);
    if (!button) throw new Error(`Expected a button named ${label}`);
    button.click();
  });
  try {
    useUIStore.setState({ mainPetKind: 'wisp', mainPetCoat: 'first', petSet: 'elementals' });
    await render(<><Slot sessionId="lead" shown /><Own session={main} main={main} look={null} chat={null} size="medium" tight={undefined} /></>);
    const { PET_SETS } = await import('./petState');
    const elementals = new Set<string>(PET_SETS.elementals);
    expect(team.pets[0].look.kind).not.toBe('wisp');
    expect(elementals).toContain(team.pets[0].look.kind);
    await act(async () => { document.querySelector('[data-own-pet-state]')?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })); });
    const groups = [...document.querySelectorAll('[data-pet-picker] [role="group"] [role="group"]')];
    expect(groups.map((group) => [group.getAttribute('aria-label'), group.querySelectorAll('button').length])).toEqual([['Animals', 9], ['Plants', 7], ['Elementals', 4]]);
    await click('Ghost');
    await click('Color 2');
    expect([useUIStore.getState().mainPetKind, useUIStore.getState().mainPetCoat]).toEqual(['ghost', 'second']);
    expect(team.pets[0].look.kind).not.toBe('ghost');
    expect(elementals).toContain(team.pets[0].look.kind);
    await act(async () => useUIStore.setState({ petSet: 'plants' }));
    expect(new Set<string>(PET_SETS.plants)).toContain(team.pets[0].look.kind);
    await click('Frog');
    expect([useUIStore.getState().mainPetKind, useUIStore.getState().mainPetCoat]).toEqual(['frog', 'first']);
  } finally {
    useUIStore.setState({ mainPetKind, mainPetCoat, petSet });
  }
});

test('the main pet can be dragged along the composer, still opens on a click and comes home when it needs the user', async () => {
  const main = { id: lead.id, directory };
  const matchMedia = window.matchMedia.bind(window);
  const reduced = spyOn(window, 'matchMedia').mockImplementation((query) => Object.defineProperty(matchMedia(query), 'matches', { value: true }));
  await render(<Own session={main} main={main} look={null} chat={null} size="medium" tight={undefined} />);
  const column = document.querySelector<HTMLElement>('.chat-input-column');
  const slot = document.querySelector<HTMLElement>('.oc-pet-slot');
  const button = slot?.querySelector('button');
  if (!column || !slot || !button) throw new Error('Expected the main pet');
  spyOn(column, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 200, 600, 100));
  spyOn(slot, 'getBoundingClientRect').mockReturnValue(new DOMRect(12, 260, 36, 40));
  Object.defineProperty(slot, 'offsetWidth', { value: 36 });
  const point = (type: string, x: number) => new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 1, pointerType: 'mouse', clientX: x, clientY: 280 });
  const drag = (by: number) => act(async () => {
    button.dispatchEvent(point('pointerdown', 100));
    window.dispatchEvent(point('pointermove', 100 + by));
    window.dispatchEvent(point('pointerup', 100 + by));
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  });
  const isCardOpen = () => document.querySelector('.oc-pet-card') !== null;
  document.body.setAttribute('data-composer-bound', '');
  try {
    await drag(200);
    expect(button.style.transform).toContain('translate(200.00px,0.00px)');
    expect(slot.hasAttribute('data-away')).toBe(true);
    expect(isCardOpen()).toBe(false);

    const nearGround = () => slot.style.getPropertyValue('--near-ground');
    const raise = (type: string, by: number) => new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, pointerType: 'mouse', clientX: 100, clientY: 280 - by });
    await act(async () => { button.dispatchEvent(raise('pointerdown', 0)); window.dispatchEvent(raise('pointermove', 9)); });
    expect(Number(nearGround())).toBeCloseTo(0.5, 1);
    expect(slot.style.getPropertyValue('--off-y')).toBe('-9.00px');
    await act(async () => { window.dispatchEvent(raise('pointermove', 60)); });
    expect(Number(nearGround())).toBe(0);
    await act(async () => { window.dispatchEvent(raise('pointerup', 60)); });
    expect(Number(nearGround())).toBe(1);

    await drag(2);
    expect(button.style.transform).toContain('translate(200.00px');
    expect(isCardOpen()).toBe(true);

    await drag(5_000);
    expect(button.style.transform).toContain('translate(540.00px');
    expect(isCardOpen()).toBe(false);

    await publish({ session_status: { lead: { type: 'busy' } }, permission: { lead: [{ id: 'perm', sessionID: lead.id, action: 'read', resources: ['a.ts'] }] } });
    expect(button.style.transform).toBe('');
    expect(slot.hasAttribute('data-away')).toBe(false);

    await publish({ permission: {} });
    await drag(200);
    await drag(-190);
    expect(button.style.transform).toBe('');
  } finally {
    document.body.removeAttribute('data-composer-bound');
    reduced.mockRestore();
  }
});

test('a click on the main agent that needs the user goes to the waiting request and opens no card', async () => {
  const { useRequestReveal } = await import('@/sync/request-reveal');
  const revealed: string[] = [];
  const onReveal = (id: string) => { revealed.push(id); };
  const requestIds = ['perm'];
  const Dock = () => {
    useRequestReveal(requestIds, onReveal);
    return <div data-floating-panel-root="true" tabIndex={-1} />;
  };
  const main = { id: lead.id, directory };
  await render(<><Own session={main} main={main} look={null} chat={document.body} size="medium" tight={undefined} /><Dock /></>);
  const click = () => act(async () => { document.querySelector<HTMLElement>('[data-own-pet-state]')?.click(); });

  await click();
  expect(document.querySelector('.oc-pet-card')).not.toBeNull();
  await publish({ session_status: { lead: { type: 'busy' } }, permission: { lead: [{ id: 'perm', sessionID: lead.id, action: 'read', resources: ['a.ts'] }] } });
  expect(document.querySelector('.oc-pet-card')).toBeNull();

  await click();
  expect(revealed).toEqual(['perm']);
  expect(document.querySelector('.oc-pet-card')).toBeNull();
  expect(document.activeElement).toBe(document.querySelector('[data-floating-panel-root]'));
});

test("a failed main agent's card shows the error and tries again once, without sending the prompt again", async () => {
  const resume = spyOn(modules.opencodeClient, 'resumeWithSyntheticInput').mockImplementation(async () => undefined);
  const applied = spyOn(modules.opencodeClient, 'applySendSelection').mockImplementation(async () => undefined);
  const { MainAgentCard } = await import('./MainAgentCard');
  const failed: Session = { ...lead, outcome: 'failed' };
  const answered: Message = { id: 'a1', sessionID: lead.id, role: 'assistant', time: { created: 2, completed: 3 }, agent: 'build', modelID: 'model', providerID: 'provider', cost: 0, tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, error: { type: 'provider.error', message: 'Your quota is used up.' } };
  modules.useConfigStore.setState({ isConnected: true, hasEverConnected: true });
  const { SessionMessageLoader } = await import('@/sync/session-message-loader');
  const loaded = spyOn(SessionMessageLoader.prototype, 'coversHistory').mockReturnValue(true);
  await publish({ session: [failed], message: { lead: [prompt('p1'), answered] }, part: { p1: [], a1: [] } });
  await render(<MainAgentCard session={failed} directory={directory} onLeave={() => undefined} />);
  const button = (text: string) => [...document.querySelectorAll('button')].find((candidate) => candidate.textContent?.includes(text));
  expect(button('Your quota is used up.')).toBeDefined();
  await act(async () => button('Try again')?.click());
  await act(async () => button('Try again')?.click());
  expect(resume.mock.calls.map(([{ sessionId, metadata }]) => [sessionId, metadata])).toEqual([[lead.id, { source: 'retry' }]]);
  await render(<MainAgentCard session={{ ...failed, revert: { messageID: 'p1' } }} directory={directory} onLeave={() => undefined} />);
  expect(button('Try again')).toBeUndefined();
  for (const spy of [resume, applied, loaded]) spy.mockRestore();
});

test('a click on the main agent puts an open side question away before it shows the waiting request', async () => {
  const { SessionDocks } = await import('@/components/chat/column/SessionDocks');
  const { useBtwStore } = await import('@/stores/useBtwStore');
  const main = { id: lead.id, directory };
  await publish({ session_status: { lead: { type: 'busy' } }, permission: { lead: [{ id: 'perm', sessionID: lead.id, action: 'read', resources: ['a.ts'] }] } });
  useBtwStore.getState().setPanelState(lead.id, { pending: true, collapsed: false });
  const { useAgentSearchQuery } = await import('@/components/chat/useAgentSearchQuery');
  const focusInput = () => document.querySelector('textarea')?.focus();
  const Composer = () => {
    const isAside = useBtwStore((state) => state.byParent[lead.id]?.collapsed === false);
    useAgentSearchQuery({ isOpen: false, returnsFocus: !isAside, focusInput });
    return <textarea />;
  };
  await render(<><Composer /><Own session={main} main={main} look={null} chat={document.body} size="medium" tight={undefined} /><modules.ChatColumnSessionContext.Provider value={{ sessionId: lead.id, directory }}><SessionDocks directory={directory} hidden={false} onExitBtw={() => undefined} /></modules.ChatColumnSessionContext.Provider></>);
  await act(async () => { document.querySelector<HTMLElement>('[data-own-pet-state]')?.click(); });
  await act(async () => { await new Promise((resolve) => requestAnimationFrame(resolve)); });
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Permission required');
  useBtwStore.getState().clearPanelState(lead.id);
});

test("in a subagent's chat only the main agent can be clicked, and it goes back", async () => {
  const { ChatColumnActionsContext } = modules;
  const opened: [string, string | null][] = [];
  const actions = { pinned: false, openSession: (id: string, at: string | null) => { opened.push([id, at]); }, openTimelineDialog: () => undefined, focusInput: () => undefined };
  await render(
    <ChatColumnActionsContext.Provider value={actions}>
      <Own session={{ id: agent.id, directory }} main={{ id: lead.id, directory }} look={{ kind: 'cat', coat: 0, hasHat: false }} chat={null} size="medium" tight={undefined} />
    </ChatColumnActionsContext.Provider>,
  );
  expect(document.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Agent, Working');
  const buttons = [...document.querySelectorAll('button')];
  expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(['Return to: Lead, Idle']);
  await act(async () => buttons[0].click());
  expect(opened).toEqual([[lead.id, directory]]);
  expect(document.querySelector('[data-pet-picker]')).toBeNull();
});

test('only the verifier of a swarm wears the hat', async () => {
  const checker: Session = { ...agent, id: 'checker', time: { created: 2, updated: 2 } };
  await publish({ session: [lead, agent, checker], session_status: { agent: { type: 'busy' }, checker: { type: 'busy' } } });
  answer = async () => Response.json({ team: { run: lead.id, members: [member, { ...member, name: 'check', agent: 'verifier', session: checker.id }] } });
  await render(<Slot sessionId="lead" shown />);
  expect(Object.fromEntries(team.pets.map(({ id, look }) => [id, look.hasHat]))).toEqual({ agent: false, checker: true });
});

test('a swarm cheers together once every member is done and none is working', async () => {
  const checker: Session = { ...agent, id: 'checker', time: { created: 2, updated: 2 } };
  const busy = { type: 'busy' } as const;
  const idle = { type: 'idle' } as const;
  const reported = (checkerDone: boolean) => async () => Response.json({ team: { run: lead.id, members: [
    { ...member, done: true }, { ...member, name: 'check', session: checker.id, done: checkerDone },
  ] } });
  jest.useFakeTimers();
  answer = reported(false);
  await publish({ session: [lead, agent, checker], session_status: { agent: busy, checker: busy } });
  await render(<Slot sessionId="lead" shown />);
  await publish({ session_status: { agent: idle, checker: busy } });
  expect(Object.fromEntries(states())).toEqual({ agent: 'idle', checker: 'think' });
  expect(team.pets.some(({ cheersWithSwarm }) => cheersWithSwarm)).toBe(false);

  answer = reported(true);
  await act(async () => { jest.advanceTimersByTime(2_000); });
  expect(Object.fromEntries(states())).toEqual({ agent: 'idle', checker: 'think' });
  await publish({ session_status: { agent: idle, checker: idle } });
  expect(Object.fromEntries(states())).toEqual({ agent: 'done', checker: 'done' });
  expect(team.pets.every(({ cheersWithSwarm }) => cheersWithSwarm)).toBe(true);
});

test('only posts made while the chat is open are delivered, once', async () => {
  const post = (n: number) => ({ n, from: 'api', to: ['coordinator'] });
  const posted = (...numbers: number[]) => async () => Response.json({ team: { run: lead.id, members: [member], posts: numbers.map(post) } });
  const nextRead = () => act(async () => { jest.advanceTimersByTime(2_000); });
  jest.useFakeTimers();
  answer = posted(1, 2);
  await render(<Slot sessionId="lead" shown />);
  expect(team.mail).toEqual([]);

  answer = posted(1, 2, 3);
  await nextRead();
  const delivered = team.mail;
  expect(delivered).toEqual([{ from: agent.id, to: [lead.id] }]);

  await render(<Slot sessionId="other" shown />);
  await render(<Slot sessionId="lead" shown />);
  expect(team.mail).toBe(delivered);
  await render(<Slot sessionId="lead" shown={false} />);
  await render(<Slot sessionId="lead" shown />);
  expect(team.mail).toEqual([]);
});

test('switching sessions keeps the last answer, also when the next read fails', async () => {
  answer = async (runId) => (runId === lead.id ? swarm() : noSwarm());
  await render(<Slot sessionId="lead" shown />);
  await outcome('completed');
  await render(<Slot sessionId="other" shown />);
  answer = async () => Response.json({ error: 'unreadable' }, { status: 500 });
  const warn = spyOn(console, 'warn').mockImplementation(() => undefined);
  await render(<Slot sessionId="lead" shown />);
  warn.mockRestore();
  expect(states()).toEqual([['agent', 'idle']]);
  expect(team.swarmUnreadable).toBe(true);
});

test('a server without the swarm route means no swarm, not a warning', async () => {
  answer = async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
  await render(<Slot sessionId="lead" shown />);
  expect(team.swarmUnreadable).toBe(false);
  await outcome('completed');
  expect(states()).toEqual([['agent', 'done']]);
});

test('a finished agent is on stage or in the finished list, never both', async () => {
  await render(<Slot sessionId="lead" shown />);
  expect(listed()).toEqual([]);
  await outcome('failed');
  expect([states(), listed()]).toEqual([[['agent', 'failed']], []]);
  await act(async () => team.dismiss('agent'));
  expect([states(), listed()]).toEqual([[], [['agent', 'failed']]]);
  await publish({ session_status: { agent: { type: 'busy' } } });
  expect([states(), listed()]).toEqual([[['agent', 'think']], []]);
});

test('an agent that finishes behind the count goes straight to the list, a failed one after the next prompt', async () => {
  const at = (id: string, created: number): Session => ({ ...agent, id, title: id, time: { created, updated: created } });
  const busy = { type: 'busy' } as const;
  const idle = { type: 'idle' } as const;
  await publish({ session: [lead, at('a', 1), at('b', 2), at('c', 3)], session_status: { a: busy, b: busy, c: busy } });
  await render(<Slot sessionId="lead" shown limit={1} />);
  expect([states(), team.overflow, listed()]).toEqual([[['a', 'think']], 2, []]);

  await act(async () => modules.useGlobalSessionStatusStore.setState({ observedById: new Map([['c', { directory, outcome: 'failed' }]]) }));
  await publish({ session_status: { a: busy, b: idle, c: idle } });
  expect([states(), team.overflow, listed()]).toEqual([[['a', 'think']], 1, [['b', 'succeeded']]]);

  await publish({ message: { lead: [prompt('p1'), prompt('p2')] } });
  expect([states(), team.overflow, listed()]).toEqual([[['a', 'think']], 0, [['c', 'failed'], ['b', 'succeeded']]]);
});

test('unloading the messages of the lead is not a new prompt', async () => {
  await render(<Slot sessionId="lead" shown />);
  await outcome('failed');
  await publish({ message: {} });
  expect(states()).toEqual([['agent', 'failed']]);
  expect(team.pets[0].promptedSinceFailure).toBe(false);
});

test('the list says how an agent ended from its own record, not from what the lead was told', async () => {
  const ended = (id: string, idle: number, result: Session['outcome']): Session => ({ ...agent, id, title: id, outcome: result, time: { created: 1, updated: idle, idle } });
  const cancelled: Message = { id: 'report', sessionID: lead.id, role: 'synthetic', time: { created: 2 }, text: 'Cancelled.', metadata: { source: 'subagent', childID: 'cancelled', state: 'error' } };
  const idle = { type: 'idle' } as const;
  answer = async () => Response.json({ team: { run: lead.id, members: [{ ...member, session: 'resting' }] } });
  await publish({
    session: [lead, ended('unreported', 40, 'failed'), ended('cancelled', 30, 'interrupted'), ended('resting', 20, 'succeeded'), ended('fine', 10, 'succeeded')],
    session_status: { unreported: idle, cancelled: idle, resting: idle, fine: idle },
    message: { lead: [prompt('p1'), cancelled] },
  });
  await render(<Slot sessionId="lead" shown />);
  expect(listed()).toEqual([['unreported', 'failed'], ['cancelled', 'stopped'], ['resting', 'idle'], ['fine', 'succeeded']]);

  const { FinishedAgents } = modules;
  await render(<><Slot sessionId="lead" shown /><FinishedAgents finished={team.finished} directory={directory} chat={null} dimmed /></>);
  await act(async () => document.querySelector<HTMLButtonElement>('[data-finished-agents]')?.click());
  const lines = [...document.querySelectorAll('.oc-pet-bubble button')].map((line) => line.textContent);
  expect(lines.slice(0, 3)).toEqual(['unreportedFailed', 'cancelledStopped', 'restingIdle']);
  expect(document.querySelectorAll('.oc-pet-bubble [data-still]').length).toBe(4);
});

test('agents that ended before the chat was opened are listed newest first', async () => {
  const at = (id: string, idle: number, result: Session['outcome']): Session => ({ ...agent, id, title: id, outcome: result, time: { created: 1, updated: idle, idle } });
  const report: Message = { id: 'report', sessionID: lead.id, role: 'synthetic', time: { created: 2 }, text: 'The model stopped answering.', metadata: { source: 'subagent', childID: 'older', state: 'error' } };
  await publish({
    session: [lead, at('older', 10, 'failed'), at('newer', 20, 'succeeded')],
    session_status: { older: { type: 'idle' }, newer: { type: 'idle' } },
    message: { lead: [prompt('p1'), report] },
  });
  await render(<Slot sessionId="lead" shown />);
  expect(states()).toEqual([]);
  expect(listed()).toEqual([['newer', 'succeeded'], ['older', 'failed']]);

  const { FinishedAgents } = modules;
  await render(<><Slot sessionId="lead" shown /><FinishedAgents finished={team.finished} directory={directory} chat={null} dimmed /></>);
  const click = (find: (button: HTMLButtonElement) => boolean) => act(async () => [...document.querySelectorAll('button')].find(find)?.click());
  await click((button) => button.dataset.finishedAgents === '2');
  await click((button) => button.textContent === 'olderFailed');
  expect(document.body.textContent).toContain('The model stopped answering.');
  await click((button) => button.getAttribute('aria-label') === 'Back to finished agents');
  expect(document.body.textContent).toContain('newer');
  expect(document.body.textContent).not.toContain('The model stopped answering.');
});

test('the title opens the chat of a subagent, with Shift beside this one', async () => {
  const { PetBubble } = modules;
  const calls: unknown[] = [];
  const nothing = () => undefined;
  const actions = { pinned: false, openSession: (id: string) => { calls.push(['chat', id]); }, openTimelineDialog: nothing, focusInput: nothing };
  await render(<Slot sessionId="lead" shown />);
  await render(
    <modules.ChatColumnActionsContext.Provider value={actions}>
      <Slot sessionId="lead" shown />
      <PetBubble pet={team.pets[0]} state="think" title="Agent" directory={directory} openSideChat={(id) => calls.push(['side', id])} onLeave={() => calls.push('closed')} />
    </modules.ChatColumnActionsContext.Provider>,
  );
  const title = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Agent');
  await act(async () => title?.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })));
  await act(async () => title?.click());
  expect(calls).toEqual(['closed', ['side', 'agent'], 'closed', ['chat', 'agent']]);
});

test('a working subagent can be stopped once from its card, a finished one cannot', async () => {
  const stop = spyOn(modules.opencodeClient, 'stopSubagent').mockImplementation(async () => undefined);
  const { PetBubble } = modules;
  const stopButton = () => [...document.querySelectorAll('button')].find((button) => button.getAttribute('aria-label') === 'Stop subagent');
  const show = (state: 'think' | 'done' | 'queued' | 'blocked') => render(<><Slot sessionId="lead" shown /><PetBubble pet={team.pets[0] ?? team.finished[0]} state={state} title="Agent" directory={directory} openSideChat={() => undefined} onLeave={() => undefined} /></>);
  await render(<Slot sessionId="lead" shown />);
  for (const waiting of ['queued', 'blocked'] as const) {
    await show(waiting);
    expect(stopButton()).toBeUndefined();
  }
  await show('think');
  await act(async () => stopButton()?.click());
  await act(async () => stopButton()?.click());
  expect(stop.mock.calls).toEqual([[{ sessionID: 'lead', directory, childSessionID: 'agent', description: 'Agent' }]]);
  await show('done');
  expect(stopButton()).toBeUndefined();
  stop.mockRestore();
});

test('a report is drawn with its formatting and its UI blocks, and can be copied', async () => {
  const report = (text: string): Message => ({ id: 'report', sessionID: lead.id, role: 'synthetic', time: { created: 2 }, text, metadata: { source: 'subagent', childID: agent.id, state: 'completed' } });
  const { PetBubble } = modules;
  await modules.preloadMarkdownRenderer();
  const show = async (text: string) => {
    await publish({ session_status: { agent: { type: 'idle' } }, message: { lead: [prompt('p1'), report(text)] } });
    await render(<Slot sessionId="lead" shown />);
    await render(<><Slot sessionId="lead" shown /><PetBubble pet={team.finished[0]} state="done" title="Agent" directory={directory} openSideChat={() => undefined} onLeave={() => undefined} /></>);
  };
  await show('Nine files, **nothing** broken.');
  expect(document.querySelector('[data-pet-report]')?.textContent).toContain('Nine files, nothing broken.');
  expect([...document.querySelectorAll('[data-pet-report] button')].map((button) => button.getAttribute('aria-label') ?? button.textContent)).toContain('Copy');

  await show('```openui-lang\nroot = Stack([a])\na = Text("Five findings")\n```');
  expect(document.querySelector('[data-pet-report]')?.textContent).toContain('Five findings');
  expect(document.body.textContent).not.toContain('root = Stack');
});

test("a report that is not in the loaded chat comes whole and formatted from the agent's own messages", async () => {
  const { PetBubble } = modules;
  const { SessionMessageLoader } = await import('@/sync/session-message-loader');
  const loaded = spyOn(SessionMessageLoader.prototype, 'coversHistory').mockReturnValue(true);
  await modules.preloadMarkdownRenderer();
  const answered: Message = { id: 'a1', sessionID: agent.id, role: 'assistant', time: { created: 2, completed: 3 }, agent: 'build', modelID: 'model', providerID: 'provider', cost: 0, tokens: agent.tokens };
  const text = `Nine files, **nothing** broken.\n\n${'word '.repeat(200)}\n\nThe end.`;
  await publish({
    session_status: { agent: { type: 'idle' } },
    message: { lead: [prompt('p1')], agent: [{ ...prompt('p2'), sessionID: agent.id }, answered] },
    part: { p2: [], a1: [{ id: 't1', sessionID: agent.id, messageID: 'a1', type: 'text', text }] },
  });
  await outcome('completed');
  await render(<Slot sessionId="lead" shown />);
  await render(<><Slot sessionId="lead" shown /><PetBubble pet={team.finished[0]} state="done" title="Agent" directory={directory} openSideChat={() => undefined} onLeave={() => undefined} /></>);
  const report = document.querySelector('[data-pet-report]');
  expect(report?.textContent).toContain('The end.');
  expect(report?.querySelectorAll('p').length).toBeGreaterThan(1);
  loaded.mockRestore();
});

test('a request in the bubble ignores the permission shortcuts', async () => {
  const reply = spyOn(modules.opencodeClient, 'replyToPermission').mockImplementation(async () => true);
  const { PetRequest } = modules;
  modules.useConfigStore.setState({ isConnected: true, hasEverConnected: true });
  modules.useAuthSessionStore.setState({ state: 'ok' });
  modules.useConnectionRecoveryStore.setState({ reached: true, actionsUnavailable: false });
  await render(<PetRequest permission={{ id: 'perm', sessionID: agent.id, action: 'read', resources: ['a.ts'] }} directory={directory} />);
  await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', altKey: true, bubbles: true, cancelable: true })));
  expect(reply).not.toHaveBeenCalled();
  await act(async () => [...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Allow once'))?.click());
  expect(reply).toHaveBeenCalledTimes(1);
  reply.mockRestore();
});

test('an answer typed into the bubble is still there after it closes', async () => {
  const form: FormRequest = { id: 'form', sessionID: agent.id, title: 'Question', fields: [{ key: 'answer', type: 'string' }] };
  await publish({ form: { agent: [form] } });
  await render(<Slot sessionId="lead" shown />);
  const { PetBubble } = modules;
  const bubble = () => <PetBubble pet={team.pets[0]} state="needs" title="Agent" directory={directory} openSideChat={() => undefined} onLeave={() => undefined} />;
  const field = () => document.querySelector<HTMLInputElement | HTMLTextAreaElement>('textarea, input');
  await render(<><Slot sessionId="lead" shown />{bubble()}</>);
  const input = field();
  if (!input) throw new Error('Expected an answer field');
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set?.call(input, 'half an answer');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await render(<Slot sessionId="lead" shown />);
  expect(field()).toBeNull();
  await render(<><Slot sessionId="lead" shown />{bubble()}</>);
  expect(field()?.value).toBe('half an answer');
});
