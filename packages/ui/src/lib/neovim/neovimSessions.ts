import { create } from 'zustand';

import { getRegisteredRuntimeAPIs } from '@/contexts/runtimeAPIRegistry';
import type { TerminalStreamEvent } from '@/lib/api/types';
import { isDesktopLocalOriginActive } from '@/lib/desktop';
import { setDesktopUnsavedGuard } from '@/lib/desktopUnsavedGuard';
import { setHeldFileTexts, type HeldFileTextResult } from '@/lib/fileDrafts';
import { rebaseMovedPath, subscribeToFilePathMoves } from '@/lib/filePathMoves';
import { subscribeOpenchamberEvents } from '@/lib/openchamberEvents';
import { captureRuntimeInstance, getRuntimeKey, subscribeRuntimeEndpointChanged } from '@/lib/runtime-switch';
import { sessionEvents } from '@/lib/sessionEvents';
import {
  NeovimRequestError,
  openNeovim,
  readNeovimAvailability,
  readNeovimState,
  sendNeovimCommand,
  type NeovimAvailability,
  type NeovimCommand,
  type NeovimState,
} from './neovimApi';

export type NeovimSession = {
  directory: string;
  sessionId: string;
  state: NeovimState | null;
  shownPath: string | null;
  openId: number | null;
  followedEntered: number;
  failure: string | null;
  declined: boolean;
};

type NeovimStore = {
  availability: NeovimAvailability | null;
  sessions: Record<string, NeovimSession>;
};

type NeovimView = {
  cols?: number;
  rows?: number;
  themeMode: 'light' | 'dark';
  terminalBackground: string;
  terminalForeground: string;
};

type ScreenListener = (event: TerminalStreamEvent) => void;

type Connection = {
  queue: Promise<void>;
  sessionId: string | null;
  close: (() => void) | null;
  screen: ScreenListener | null;
};

const MISSING: NeovimAvailability = { status: 'missing', version: null };

export const useNeovimStore = create<NeovimStore>()(() => ({ availability: null, sessions: {} }));

const connections = new Map<string, Connection>();
let stopListening: (() => void) | null = null;

const connectionOf = (directory: string): Connection => {
  const existing = connections.get(directory);
  if (existing) return existing;
  const created: Connection = { queue: Promise.resolve(), sessionId: null, close: null, screen: null };
  connections.set(directory, created);
  return created;
};

const publishUnsaved = (): void => {
  const runtimeKey = getRuntimeKey();
  const texts = Object.values(useNeovimStore.getState().sessions).flatMap((session) => (
    (session.state?.unsaved ?? []).map(({ path }) => ({
      runtimeKey,
      path,
      save: () => runNeovimCommand(session.directory, { t: 'save', path }),
      discard: () => runNeovimCommand(session.directory, { t: 'close', path, discard: true }),
    }))
  ));
  setHeldFileTexts(texts);
  setDesktopUnsavedGuard('neovim', texts.length > 0 && isDesktopLocalOriginActive() ? 'Neovim' : null);
};

const patchSession = (directory: string, change: Partial<NeovimSession>): void => {
  const current = useNeovimStore.getState().sessions[directory];
  if (!current) return;
  useNeovimStore.setState((store) => ({ sessions: { ...store.sessions, [directory]: { ...current, ...change } } }));
};

const settleFailedOpen = (directory: string): void => {
  const session = useNeovimStore.getState().sessions[directory];
  const failed = session?.state?.failedOpen;
  if (failed && failed.id === session.openId) patchSession(directory, { shownPath: null, openId: null, failure: failed.error });
};

const applyState = (sessionId: string, state: NeovimState): void => {
  const session = Object.values(useNeovimStore.getState().sessions).find((entry) => entry.sessionId === sessionId);
  if (!session || (session.state && session.state.revision > state.revision)) return;
  const stillUnsaved = new Set(state.unsaved.map((file) => file.path));
  const saved = state.running ? (session.state?.unsaved ?? []).filter((file) => !stillUnsaved.has(file.path)) : [];
  patchSession(session.directory, { state });
  settleFailedOpen(session.directory);
  publishUnsaved();
  const paths = saved.flatMap(({ path }) => (path.startsWith(`${session.directory}/`) ? [path.slice(session.directory.length + 1)] : []));
  if (paths.length > 0) sessionEvents.requestGitRefresh({ directory: session.directory, paths });
};

const markEnded = (sessionId: string): void => {
  const state = Object.values(useNeovimStore.getState().sessions).find((entry) => entry.sessionId === sessionId)?.state;
  if (state?.running) applyState(sessionId, { ...state, running: false, unsaved: [], path: null });
};

const reset = (): void => {
  for (const connection of connections.values()) connection.close?.();
  connections.clear();
  useNeovimStore.setState({ availability: null, sessions: {} });
  publishUnsaved();
};

const listen = (): void => {
  if (stopListening) return;
  const stops = [
    subscribeOpenchamberEvents((event) => {
      if (event.type === 'neovim-state') applyState(event.sessionId, event.state);
      if (event.type !== 'event-stream-ready') return;
      for (const { sessionId, state } of Object.values(useNeovimStore.getState().sessions)) {
        if (!state?.running) continue;
        const isCurrent = captureRuntimeInstance();
        void readNeovimState(sessionId).then(
          (latest) => { if (isCurrent()) applyState(sessionId, latest); },
          (error) => { if (isCurrent() && error instanceof NeovimRequestError && error.code === 'NEOVIM_NOT_RUNNING') markEnded(sessionId); },
        );
      }
    }),
    subscribeRuntimeEndpointChanged(reset),
    subscribeToFilePathMoves(({ runtimeKey, from, to }) => {
      if (runtimeKey !== getRuntimeKey()) return;
      for (const session of Object.values(useNeovimStore.getState().sessions)) {
        if (!session.state?.running) continue;
        const moved = session.shownPath ? rebaseMovedPath(session.shownPath, from, to) : null;
        if (moved) patchSession(session.directory, { shownPath: moved });
        void runNeovimCommand(session.directory, { t: 'move', path: from, to });
      }
    }),
  ];
  stopListening = () => { for (const stop of stops) stop(); };
};

export const stopNeovimSessions = (): void => {
  stopListening?.();
  stopListening = null;
  reset();
};

export const loadNeovimAvailability = async (): Promise<void> => {
  listen();
  const isCurrent = captureRuntimeInstance();
  const availability = await readNeovimAvailability().catch(() => MISSING);
  if (isCurrent()) useNeovimStore.setState({ availability });
};

const connect = (directory: string, sessionId: string): void => {
  const connection = connectionOf(directory);
  connection.close?.();
  connection.sessionId = sessionId;
  const subscription = getRegisteredRuntimeAPIs()?.terminal.connect(sessionId, {
    onEvent: (event) => connection.screen?.(event),
    onError: (_error, fatal) => { if (fatal) markEnded(sessionId); },
  }, directory);
  connection.close = subscription ? () => subscription.close() : null;
};

export const attachNeovimScreen = (directory: string, screen: ScreenListener): (() => void) => {
  const connection = connectionOf(directory);
  connection.screen = screen;
  const session = useNeovimStore.getState().sessions[directory];
  if (session?.state?.running && connection.sessionId === session.sessionId) connect(directory, session.sessionId);
  return () => { if (connection.screen === screen) connection.screen = null; };
};

export const resizeNeovim = (directory: string, cols: number, rows: number): void => {
  const session = useNeovimStore.getState().sessions[directory];
  if (!session?.state?.running) return;
  void getRegisteredRuntimeAPIs()?.terminal.resize({ sessionId: session.sessionId, cols, rows, directory }).catch(() => undefined);
};

export const typeInNeovim = (directory: string, data: string): void => {
  const session = useNeovimStore.getState().sessions[directory];
  if (!session?.state?.running) return;
  void getRegisteredRuntimeAPIs()?.terminal.sendInput(session.sessionId, data, directory).catch(() => undefined);
};

export const showInNeovim = (directory: string, target: { path: string; line?: number; column?: number }, view: () => NeovimView): Promise<void> => {
  listen();
  const connection = connectionOf(directory);
  const isCurrent = captureRuntimeInstance();
  connection.queue = connection.queue.then(async () => {
    if (!isCurrent()) return;
    const before = useNeovimStore.getState().sessions[directory];
    if (!before) {
      const session: NeovimSession = {
        directory, sessionId: `nvim-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        state: null, shownPath: null, openId: null, followedEntered: 0, failure: null, declined: false,
      };
      useNeovimStore.setState((store) => ({ sessions: { ...store.sessions, [directory]: session } }));
    }
    const { sessionId, state } = useNeovimStore.getState().sessions[directory];
    patchSession(directory, { failure: null });
    try {
      const opened = await openNeovim({ sessionId, cwd: directory, ...target, ...view() });
      if (!isCurrent()) return;
      const started = !state?.running;
      patchSession(directory, { sessionId: opened.sessionId, shownPath: target.path, openId: opened.openId });
      if (started) patchSession(directory, { followedEntered: opened.state.entered });
      applyState(opened.sessionId, opened.state);
      settleFailedOpen(directory);
      if (!started) return;
      connect(directory, opened.sessionId);
      const { cols, rows } = view();
      if (cols && rows) resizeNeovim(directory, cols, rows);
    } catch (error) {
      if (isCurrent()) patchSession(directory, { failure: error instanceof Error ? error.message : String(error) });
    }
  });
  return connection.queue;
};

const resultOf = (error: unknown): HeldFileTextResult => {
  if (!(error instanceof NeovimRequestError)) return 'failed';
  if (error.code === 'NEOVIM_CONFLICT') return 'conflict';
  return error.code === 'NEOVIM_BUSY' ? 'busy' : 'failed';
};

export async function runNeovimCommand(directory: string, command: NeovimCommand): Promise<HeldFileTextResult> {
  const session = useNeovimStore.getState().sessions[directory];
  if (!session) return 'failed';
  const isCurrent = captureRuntimeInstance();
  try {
    await sendNeovimCommand(session.sessionId, command);
  } catch (error) {
    return resultOf(error);
  }
  if (!isCurrent()) return 'failed';
  if (command.t === 'compare' || command.t === 'move') return 'done';
  if (command.t === 'close' && useNeovimStore.getState().sessions[directory]?.shownPath === command.path) patchSession(directory, { shownPath: null });
  const { state } = useNeovimStore.getState().sessions[directory] ?? {};
  if (state) applyState(session.sessionId, { ...state, unsaved: state.unsaved.filter((file) => file.path !== command.path) });
  return 'done';
}

export const takeEnteredFile = (directory: string): string | null => {
  const session = useNeovimStore.getState().sessions[directory];
  if (!session?.state || session.state.entered === session.followedEntered) return null;
  patchSession(directory, { followedEntered: session.state.entered });
  return session.state.path;
};

export const markNeovimShows = (directory: string, path: string): void => patchSession(directory, { shownPath: path, openId: null, failure: null });

export const setNeovimDeclined = (directory: string, declined: boolean): void => patchSession(directory, { declined });
