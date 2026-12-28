import { execFile } from 'node:child_process';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { createServer, type Server, type Socket } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import type { Application, Response } from '../shared/http-contracts.js';
import type { createTerminalRuntime } from '../terminal/runtime.js';
import { NEOVIM_BRIDGE_SCRIPT } from './bridge-script.js';
import { createScreenReplay } from './screen-replay.js';

const execFileAsync = promisify(execFile);
const VERSION_CHECK_LIMIT_MS = 30_000;
const REPLY_TIMEOUT_MS = 5000;
const COMMAND_START_LIMIT_MS = 4000;
const WINDOW_CLAIM_MS = 30_000;
const MINIMUM_VERSION = [0, 10] as const;
const MAX_SOCKET_PATH_BYTES = 100;

const sessionIdSchema = z.string().regex(/^nvim-[A-Za-z0-9-]{1,100}$/);
const filePathSchema = z.string().min(1).max(4096).refine((value) => path.isAbsolute(value) && !/[\0\r\n]/.test(value));
const openSchema = z.object({
  sessionId: sessionIdSchema,
  cwd: z.string().min(1),
  path: filePathSchema,
  line: z.number().int().positive().optional(),
  column: z.number().int().positive().optional(),
  cols: z.number().int().optional(),
  rows: z.number().int().optional(),
  themeMode: z.enum(['light', 'dark']).optional(),
  terminalBackground: z.string().optional(),
  terminalForeground: z.string().optional(),
});
const commandSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('save'), path: filePathSchema, overwrite: z.boolean().optional() }),
  z.object({ t: z.literal('reload'), path: filePathSchema }),
  z.object({ t: z.literal('compare'), path: filePathSchema }),
  z.object({ t: z.literal('close'), path: filePathSchema, discard: z.boolean().optional() }),
  z.object({ t: z.literal('move'), path: filePathSchema, to: filePathSchema }),
]);
const bridgeMessageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('ready') }),
  z.object({ t: z.literal('reply'), id: z.number(), error: z.string().optional() }),
  z.object({
    t: z.literal('state'),
    unsaved: z.union([z.array(z.object({ path: z.string(), conflict: z.boolean() })), z.object({}).transform(() => [])]),
    entered: z.number(),
    path: z.string().optional(),
  }),
]);

type OpenRequest = z.infer<typeof openSchema>;
type NeovimCommand = z.infer<typeof commandSchema>;
type BridgeRequest =
  | { t: 'redraw' }
  | { t: 'open'; id: number; path: string; real: string; line: number | undefined; column: number | undefined }
  | (NeovimCommand & { id: number; real: string | undefined; deadline: number | undefined });

export interface NeovimState {
  revision: number;
  running: boolean;
  unsaved: { path: string; conflict: boolean }[];
  entered: number;
  path: string | null;
  failedOpen: { id: number; error: string } | null;
}

interface Instance {
  sessionId: string;
  state: NeovimState;
  ready: boolean;
  exited: boolean;
  socket: Socket | null;
  queue: BridgeRequest[];
  requested: Map<string, string>;
  replies: Map<number, (error: string | null) => void>;
  started: Promise<void>;
  cwd: string;
  claimedUntil: number;
}

type NeovimTerminal = Pick<ReturnType<typeof createTerminalRuntime>, 'runProgram' | 'renameProgram' | 'isProgramRunning' | 'isAttached'>;

export interface NeovimRuntimeOptions {
  app: Pick<Application, 'get' | 'post'>;
  terminal: NeovimTerminal;
  buildAugmentedPath: () => string;
  searchPathFor: (name: string, searchPath: string) => string | null | undefined;
  broadcastUiEvent: (event: { type: 'openchamber:neovim-state'; properties: object }) => void;
  platform?: NodeJS.Platform;
}

class NeovimError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const parseVersion = (output: string) => {
  const match = /^NVIM v(\d+)\.(\d+)\.(\d+)/.exec(output);
  if (!match) return null;
  const [major, minor] = [Number(match[1]), Number(match[2])];
  return {
    text: `${match[1]}.${match[2]}.${match[3]}`,
    supported: major > MINIMUM_VERSION[0] || (major === MINIMUM_VERSION[0] && minor >= MINIMUM_VERSION[1]),
  };
};

const realPathOf = (file: string) => {
  try { return realpathSync(file); } catch { return file; }
};

const isAtOrUnder = (file: string, parent: string) => file === parent || file.startsWith(`${parent}/`);

const realPathBefore = (instance: Instance, asked: string) => {
  for (const [real, requested] of instance.requested) {
    if (!isAtOrUnder(requested, asked)) continue;
    const inside = requested.slice(asked.length);
    if (real.endsWith(inside)) return real.slice(0, real.length - inside.length);
  }
  return undefined;
};

export function createNeovimRuntime({ app, terminal, buildAugmentedPath, searchPathFor, broadcastUiEvent, platform = process.platform }: NeovimRuntimeOptions) {
  const instances = new Map<string, Instance>();
  let lastReplyId = 0;
  let lastRevision = Date.now();

  const detect = async () => {
    const executable = platform === 'win32' ? null : searchPathFor('nvim', buildAugmentedPath());
    if (!executable) return { status: 'missing' as const, version: null, executable: null };
    const version = await execFileAsync(executable, ['--version'], { timeout: VERSION_CHECK_LIMIT_MS, env: { ...process.env, PATH: buildAugmentedPath() } })
      .then(({ stdout }) => parseVersion(stdout), () => null);
    if (!version) return { status: 'missing' as const, version: null, executable: null };
    return { status: version.supported ? 'available' as const : 'outdated' as const, version: version.text, executable };
  };

  const publish = (instance: Instance, change: Partial<NeovimState>) => {
    lastRevision += 1;
    instance.state = { ...instance.state, ...change, revision: lastRevision };
    if (instances.get(instance.sessionId) === instance) {
      broadcastUiEvent({ type: 'openchamber:neovim-state', properties: { sessionId: instance.sessionId, state: instance.state } });
    }
  };

  const send = (instance: Instance, message: BridgeRequest) => {
    if (instance.ready && instance.socket) instance.socket.write(`${JSON.stringify(message)}\n`);
    else instance.queue.push(message);
  };

  const requestedPathOf = (instance: Instance, name: string) => instance.requested.get(name) ?? instance.requested.get(realPathOf(name)) ?? name;

  const receive = (instance: Instance, line: string) => {
    const message = bridgeMessageSchema.safeParse(JSON.parse(line)).data;
    if (!message) return;
    if (message.t === 'ready') {
      instance.ready = true;
      for (const queued of instance.queue.splice(0)) send(instance, queued);
    } else if (message.t === 'reply') {
      instance.replies.get(message.id)?.(message.error ?? null);
    } else {
      publish(instance, {
        unsaved: message.unsaved.map((file) => ({ ...file, path: requestedPathOf(instance, file.path) })),
        entered: message.entered,
        path: message.path ? requestedPathOf(instance, message.path) : null,
      });
    }
  };

  const listen = async (instance: Instance, socketPath: string): Promise<Server> => {
    const bridge = createServer((socket) => {
      if (instance.socket) { socket.destroy(); return; }
      instance.socket = socket;
      let rest = '';
      socket.setEncoding('utf8');
      socket.on('data', (data) => {
        const lines = `${rest}${data}`.split('\n');
        rest = lines.pop() ?? '';
        for (const line of lines) {
          try { receive(instance, line); } catch (error) { console.warn('[neovim] unreadable bridge message:', error instanceof Error ? error.message : error); }
        }
      });
      socket.on('error', () => socket.destroy());
    });
    await new Promise<void>((resolve, reject) => {
      bridge.once('error', reject);
      bridge.listen(socketPath, resolve);
    });
    return bridge;
  };

  const start = async (instance: Instance, request: OpenRequest) => {
    const found = await detect();
    if (found.status !== 'available') throw new NeovimError(409, 'NEOVIM_UNAVAILABLE', 'Neovim 0.10 or later was not found on this server');
    const base = Buffer.byteLength(path.join(os.tmpdir(), 'oc-nvim-XXXXXX', 's')) > MAX_SOCKET_PATH_BYTES ? '/tmp' : os.tmpdir();
    const folder = await mkdtemp(path.join(base, 'oc-nvim-'));
    const socketPath = path.join(folder, 's');
    const scriptPath = path.join(folder, 'bridge.lua');
    let bridge: Server | null = null;
    const cleanUp = () => {
      if (instance.exited) return;
      instance.exited = true;
      instance.socket?.destroy();
      bridge?.close();
      for (const reply of [...instance.replies.values()]) reply('Neovim closed');
      void rm(folder, { recursive: true, force: true });
      publish(instance, { running: false, unsaved: [], path: null });
    };
    const screen = createScreenReplay();
    try {
      await writeFile(scriptPath, NEOVIM_BRIDGE_SCRIPT.replace('__SOCKET__', () => JSON.stringify(socketPath)), { mode: 0o600 });
      bridge = await listen(instance, socketPath);
      await terminal.runProgram({
        sessionId: request.sessionId, cwd: request.cwd, cols: request.cols, rows: request.rows,
        themeMode: request.themeMode, terminalBackground: request.terminalBackground, terminalForeground: request.terminalForeground,
      }, {
        executable: found.executable,
        args: ['--cmd', `luafile ${scriptPath}`, '--', request.path],
        env: {},
        observe: screen.observe,
        replay: screen.replay,
        onAttach: () => {
          instance.claimedUntil = 0;
          if (instance.ready) send(instance, { t: 'redraw' });
        },
        onExit: cleanUp,
        holdsWork: () => instance.state.unsaved.length > 0,
      });
      if (!terminal.isProgramRunning(request.sessionId) && !instance.exited) throw new NeovimError(409, 'NEOVIM_START_FAILED', 'Neovim could not start in this session');
    } catch (error) {
      cleanUp();
      throw error;
    }
  };

  const takeOverLeftBehind = ({ sessionId, cwd }: OpenRequest) => {
    for (const [previousId, instance] of instances) {
      if (terminal.isAttached(previousId)) continue;
      if (instance.exited) {
        instances.delete(previousId);
        continue;
      }
      if (instance.cwd !== cwd || Date.now() < instance.claimedUntil || !terminal.renameProgram(previousId, sessionId)) continue;
      instances.delete(previousId);
      instance.sessionId = sessionId;
      instance.claimedUntil = Date.now() + WINDOW_CLAIM_MS;
      instances.set(sessionId, instance);
      return;
    }
  };

  const startInstance = (request: OpenRequest) => {
    const instance: Instance = {
      sessionId: request.sessionId,
      state: { revision: ++lastRevision, running: true, unsaved: [], entered: 0, path: request.path, failedOpen: null },
      ready: false, exited: false, socket: null, queue: [], requested: new Map(), replies: new Map(), started: Promise.resolve(),
      cwd: request.cwd, claimedUntil: Date.now() + WINDOW_CLAIM_MS,
    };
    instances.set(request.sessionId, instance);
    instance.started = start(instance, request).catch((error) => {
      instance.exited = true;
      if (instances.get(request.sessionId) === instance) instances.delete(request.sessionId);
      throw error;
    });
    return instance;
  };

  const open = async (request: OpenRequest) => {
    if (!instances.has(request.sessionId)) takeOverLeftBehind(request);
    const current = instances.get(request.sessionId);
    const instance = current && !current.exited ? current : startInstance(request);
    await instance.started;
    const real = await realpath(request.path).catch(() => request.path);
    instance.requested.set(real, request.path);
    const id = ++lastReplyId;
    instance.replies.set(id, (error) => {
      instance.replies.delete(id);
      if (error !== null && !instance.exited) publish(instance, { failedOpen: { id, error } });
    });
    send(instance, { t: 'open', id, path: request.path, real, line: request.line, column: request.column });
    return { sessionId: request.sessionId, openId: id, state: instance.state };
  };

  const run = async (sessionId: string, command: NeovimCommand) => {
    const instance = instances.get(sessionId);
    if (!instance || instance.exited) throw new NeovimError(404, 'NEOVIM_NOT_RUNNING', 'Neovim is not running');
    if (!instance.ready) throw new NeovimError(409, 'NEOVIM_BUSY', 'Neovim is waiting for an answer');
    const real = realPathBefore(instance, command.path);
    const movedFrom: string[] = [];
    if (command.t === 'move') {
      for (const [old, requested] of [...instance.requested]) {
        if (!isAtOrUnder(requested, command.path)) continue;
        const moved = `${command.to}${requested.slice(command.path.length)}`;
        const real = realPathOf(moved);
        if (real !== old) movedFrom.push(old);
        instance.requested.set(real, moved);
      }
    }
    const deadline = command.t === 'move' ? undefined : Date.now() + COMMAND_START_LIMIT_MS;
    const id = ++lastReplyId;
    const failure = await new Promise<string | null>((resolve) => {
      const settle = (error: string | null) => {
        clearTimeout(timeout);
        instance.replies.delete(id);
        resolve(error);
      };
      const timeout = setTimeout(() => settle('busy'), REPLY_TIMEOUT_MS);
      instance.replies.set(id, settle);
      send(instance, { ...command, id, real, deadline });
    });
    if (failure === 'busy') throw new NeovimError(409, 'NEOVIM_BUSY', 'Neovim is waiting for an answer');
    if (failure === 'conflict') throw new NeovimError(409, 'NEOVIM_CONFLICT', 'The file changed on disk');
    if (failure !== null) throw new NeovimError(409, 'NEOVIM_FAILED', failure);
    for (const old of movedFrom) instance.requested.delete(old);
  };

  const answer = async <Reply>(res: Response, work: () => Promise<Reply>) => {
    try {
      res.json(await work());
    } catch (error) {
      if (error instanceof NeovimError) res.status(error.status).json({ error: error.message, code: error.code });
      else res.status(400).json({ error: error instanceof Error ? error.message : 'Neovim failed' });
    }
  };
  const invalid = () => new NeovimError(400, 'NEOVIM_INVALID_REQUEST', 'Invalid Neovim request');

  app.get('/api/neovim', async (_req, res) => {
    const { status, version } = await detect();
    res.json({ status, version });
  });
  app.post('/api/neovim/open', (req, res) => answer(res, async () => {
    const request = openSchema.safeParse(req.body).data;
    if (!request) throw invalid();
    return open(request);
  }));
  app.get('/api/neovim/:sessionId', (req, res) => {
    const instance = instances.get(req.params.sessionId ?? '');
    if (!instance) return res.status(404).json({ error: 'Neovim is not running', code: 'NEOVIM_NOT_RUNNING' });
    res.json({ state: instance.state });
  });
  app.post('/api/neovim/:sessionId/command', (req, res) => answer(res, async () => {
    const command = commandSchema.safeParse(req.body).data;
    if (!command) throw invalid();
    await run(req.params.sessionId ?? '', command);
    return { success: true };
  }));
}
