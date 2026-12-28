import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { z } from 'zod';

import { createWebAPIs } from '../../../../web/src/api/index';
import { registerRuntimeAPIs } from '@/contexts/runtimeAPIRegistry';
import type { TerminalHandlers } from '@/lib/api/types';
import { closeFilesKeepingDrafts, readHeldFileText, useFileDraftsStore } from '@/lib/fileDrafts';
import { dispatchToolViewEvent } from '@/lib/openchamberEvents';
import type { NeovimState } from './neovimApi';
import { showInNeovim, stopNeovimSessions, typeInNeovim, useNeovimStore } from './neovimSessions';

const ROOT = '/repo';
const A = '/repo/a.txt';
const B = '/repo/b.txt';
const view = () => ({ themeMode: 'dark' as const, terminalBackground: '#000000', terminalForeground: '#ffffff' });

const openRequestSchema = z.object({ sessionId: z.string() });
const originalFetch = globalThis.fetch;
const commands: unknown[] = [];
const typed: string[] = [];
let refusal: { status: number; code: string } | null = null;
let openId = 0;
let handlers: TerminalHandlers | null = null;

const stateWith = (change: Partial<NeovimState>): NeovimState => ({
  revision: 1, running: true, unsaved: [], entered: 0, path: A, failedOpen: null, ...change,
});

const answer = async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
  const url = input instanceof Request ? input.url : String(input);
  const text = input instanceof Request ? await input.text() : String(init?.body);
  if (url.includes('/api/neovim/open')) {
    openId += 1;
    const { sessionId } = openRequestSchema.parse(JSON.parse(text));
    return Response.json({ sessionId, openId, state: stateWith({}) });
  }
  if (url.includes('/command')) {
    commands.push(JSON.parse(text));
    return refusal ? Response.json({ error: 'refused', code: refusal.code }, { status: refusal.status }) : Response.json({ success: true });
  }
  return new Promise<Response>(() => {});
};

const session = () => useNeovimStore.getState().sessions[ROOT];
const report = (change: Partial<NeovimState>, sessionId = session().sessionId) => {
  dispatchToolViewEvent({ type: 'openchamber:neovim-state', properties: { sessionId, state: stateWith(change) } });
};

beforeEach(async () => {
  globalThis.fetch = answer;
  const web = createWebAPIs();
  registerRuntimeAPIs({
    ...web,
    terminal: {
      ...web.terminal,
      connect: (_sessionId, next) => { handlers = next; return { close: () => {} }; },
      sendInput: async (_sessionId, data) => { typed.push(data); },
      resize: async () => {},
    },
  });
  commands.length = 0;
  typed.length = 0;
  refusal = null;
  handlers = null;
  useFileDraftsStore.setState({ drafts: {}, held: {}, pendingClose: null });
  await showInNeovim(ROOT, { path: A }, view);
});

afterEach(() => {
  stopNeovimSessions();
  registerRuntimeAPIs(null);
});
afterAll(() => { globalThis.fetch = originalFetch; });

test('closing a file with unsaved Neovim text asks first, and a clean one closes at once', () => {
  let closed = 0;
  closeFilesKeepingDrafts([A], () => { closed += 1; });
  expect(closed).toBe(1);

  report({ revision: 2, unsaved: [{ path: A, conflict: false }] });
  closeFilesKeepingDrafts([A], () => { closed += 1; });
  expect(closed).toBe(1);
  expect(useFileDraftsStore.getState().pendingClose?.paths).toEqual([A]);
});

test('Save and Discard go to Neovim, and the text stops counting as unsaved once Neovim is done', async () => {
  report({ revision: 2, unsaved: [{ path: A, conflict: false }, { path: B, conflict: false }] });
  expect(await readHeldFileText(A)?.save()).toBe('done');
  expect(readHeldFileText(A)).toBeNull();
  expect(await readHeldFileText(B)?.discard()).toBe('done');
  expect(readHeldFileText(B)).toBeNull();
  expect(commands).toEqual([{ t: 'save', path: A }, { t: 'close', path: B, discard: true }]);
});

test('a refused save or discard keeps the text and says why', async () => {
  report({ revision: 2, unsaved: [{ path: A, conflict: true }] });
  for (const [code, result] of [['NEOVIM_CONFLICT', 'conflict'], ['NEOVIM_BUSY', 'busy'], ['NEOVIM_FAILED', 'failed']] as const) {
    refusal = { status: 409, code };
    expect(await readHeldFileText(A)?.save()).toBe(result);
    expect(await readHeldFileText(A)?.discard()).toBe(result);
    expect(readHeldFileText(A)).not.toBeNull();
  }
});

test('a state that arrives late, or belongs to another window, changes nothing', () => {
  report({ revision: 5, unsaved: [{ path: A, conflict: false }] });
  report({ revision: 4 });
  report({ revision: 6 }, 'nvim-other-window');
  expect(readHeldFileText(A)).not.toBeNull();
});

test('a window whose Neovim was handed to another one shows it as closed and holds no text', () => {
  report({ revision: 2, unsaved: [{ path: A, conflict: false }] });
  handlers?.onError?.(Object.assign(new Error('Terminal session not found'), { code: 'SESSION_NOT_FOUND' }), true);
  expect(session().state?.running).toBe(false);
  expect(readHeldFileText(A)).toBeNull();
  typeInNeovim(ROOT, 'x');
  expect(typed).toEqual([]);
});

test('a file Neovim could not open is not shown as open, until a retry works', async () => {
  await showInNeovim(ROOT, { path: B }, view);
  report({ revision: 2, failedOpen: { id: openId - 1, error: 'an older open' } });
  expect(session()).toMatchObject({ shownPath: B, failure: null });
  report({ revision: 3, failedOpen: { id: openId, error: 'no such luck' } });
  expect(session()).toMatchObject({ shownPath: null, failure: 'no such luck' });
  await showInNeovim(ROOT, { path: B }, view);
  expect(session()).toMatchObject({ shownPath: B, failure: null });
});
