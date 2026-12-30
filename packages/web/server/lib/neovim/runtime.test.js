import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTerminalRuntime } from '../terminal/runtime.js';
import { readTerminalWsControlFrame } from '../terminal/terminal-ws-protocol.js';
import { createNeovimRuntime } from './runtime.js';

const found = spawnSync('nvim', ['--version'], { encoding: 'utf8' });
const nvim = found.status === 0 ? spawnSync('which', ['nvim'], { encoding: 'utf8' }).stdout.trim() : null;
const ignoresCase = fs.existsSync(os.tmpdir().toUpperCase());

const waitFor = (read, accept, label) => vi.waitFor(async () => {
  const value = await read();
  if (!accept(value)) throw new Error(`Still waiting for ${label}: ${JSON.stringify(value)}`);
  return value;
}, { timeout: 10_000, interval: 50 });

let folder;
let server;
let terminal;
let base;
let events;
let savedEnv;

const startServer = async (options = {}) => {
  const app = express();
  app.use(express.json());
  server = http.createServer(app);
  terminal = createTerminalRuntime({
    app, server, fs, path,
    buildAugmentedPath: () => process.env.PATH,
    searchPathFor: () => null, isExecutable: () => false,
    isRequestOriginAllowed: async () => true,
    rejectWebSocketUpgrade: (socket) => socket.destroy(),
    TERMINAL_INPUT_WS_HEARTBEAT_INTERVAL_MS: 30_000,
  });
  // A Neovim from the test before may still report its exit, so each server gets its own list.
  const seen = [];
  events = seen;
  createNeovimRuntime({
    app, terminal, buildAugmentedPath: () => process.env.PATH, searchPathFor: () => nvim,
    broadcastUiEvent: (event) => seen.push(event), ...options,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
};

const post = async (route, body) => {
  const response = await fetch(`${base}${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: response.status, body: await response.json() };
};
const open = (file, extra = {}) => post('/api/neovim/open', { sessionId: 'nvim-test', cwd: folder, path: file, cols: 100, rows: 30, ...extra });
const command = (body) => post('/api/neovim/nvim-test/command', body);
const state = async () => (await (await fetch(`${base}/api/neovim/nvim-test`)).json()).state;
const ready = () => waitFor(() => events, (seen) => seen.length > 0, 'the bridge');
const unsaved = (accept, label) => waitFor(state, (current) => accept(current.unsaved), label);
const type = async (keys) => {
  const { WebSocket } = await import('ws');
  const { createTerminalWsControlFrame } = await import('../terminal/terminal-ws-protocol.js');
  const socket = new WebSocket(`${base.replace('http', 'ws')}/api/terminal/ws`);
  await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject); });
  socket.send(createTerminalWsControlFrame({ t: 'write', v: 3, s: 'nvim-test', d: keys }));
  const answered = new Promise((resolve) => socket.on('message', (raw) => { if (readTerminalWsControlFrame(raw)?.t === 'pong') resolve(); }));
  socket.send(createTerminalWsControlFrame({ t: 'ping', v: 3 }));
  await answered;
  socket.close();
};
const screen = async () => {
  const { WebSocket } = await import('ws');
  const { createTerminalWsControlFrame } = await import('../terminal/terminal-ws-protocol.js');
  const socket = new WebSocket(`${base.replace('http', 'ws')}/api/terminal/ws`);
  await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject); });
  const snapshot = new Promise((resolve) => socket.on('message', (raw) => {
    const frame = readTerminalWsControlFrame(raw);
    if (frame?.t === 'snapshot') resolve(frame.history);
  }));
  socket.send(createTerminalWsControlFrame({ t: 'attach', v: 3, s: 'nvim-test' }));
  const text = await snapshot;
  socket.close();
  return text;
};

beforeEach(() => {
  folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'oc-nvim-test-')));
  savedEnv = { ...process.env };
  // An empty profile, so the developer's own config cannot decide the result.
  for (const name of ['XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME', 'XDG_CACHE_HOME']) process.env[name] = path.join(folder, name);
});

afterEach(async () => {
  await terminal?.shutdown(1000);
  await new Promise((resolve) => server.close(resolve));
  terminal = undefined;
  process.env = savedEnv;
  fs.rmSync(folder, { recursive: true, force: true });
});

describe('Neovim availability', () => {
  it('reports a server without Neovim and refuses to open a file', async () => {
    await startServer({ searchPathFor: () => null });
    expect(await (await fetch(`${base}/api/neovim`)).json()).toEqual({ status: 'missing', version: null });
    const refused = await open(path.join(folder, 'a.txt'));
    expect(refused).toMatchObject({ status: 409, body: { code: 'NEOVIM_UNAVAILABLE' } });
  });

  it.skipIf(!nvim)('starts after an earlier start failed', async () => {
    let installed = false;
    await startServer({ searchPathFor: () => (installed ? nvim : null) });
    const file = path.join(folder, 'a.txt');
    expect(await open(file)).toMatchObject({ status: 409, body: { code: 'NEOVIM_UNAVAILABLE' } });
    installed = true;
    expect(await open(file)).toMatchObject({ status: 200, body: { state: { running: true } } });
  });

  it('finds a Neovim that answers slowly on a busy machine', async () => {
    const slow = path.join(folder, 'slow-nvim');
    fs.writeFileSync(slow, '#!/bin/sh\nsleep 6\necho "NVIM v0.12.5"\n', { mode: 0o755 });
    await startServer({ searchPathFor: () => slow });
    expect(await (await fetch(`${base}/api/neovim`)).json()).toEqual({ status: 'available', version: '0.12.5' });
  }, 20_000);

  it.skipIf(!nvim)('keeps an Escape typed before Neovim finished starting', async () => {
    const file = path.join(folder, 'a.txt');
    fs.writeFileSync(file, 'one\n');
    await startServer();
    expect(await open(file)).toMatchObject({ status: 200 });
    await type('ggOmine\u001b');
    await unsaved((files) => files.length === 1, 'unsaved text');
    await type(':w\r');
    await waitFor(() => fs.readFileSync(file, 'utf8'), (text) => text === 'mine\none\n', 'the saved file');
  }, 20_000);

  it.skipIf(!nvim)('tells the user config that OpenChamber started Neovim', async () => {
    const file = path.join(folder, 'a.txt');
    fs.writeFileSync(file, 'one\n');
    fs.mkdirSync(path.join(folder, 'XDG_CONFIG_HOME', 'nvim'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'XDG_CONFIG_HOME', 'nvim', 'init.lua'), "vim.o.statusline = vim.g.openchamber == true and 'inside-app' or 'outside-app'\n");
    await startServer();
    expect(await open(file)).toMatchObject({ status: 200 });
    expect(await waitFor(screen, (text) => /(in|out)side-app/.test(text), 'the status line')).toContain('inside-app');
  }, 20_000);

  it.skipIf(!nvim)('lets the user answer the swap file prompt at startup', async () => {
    const file = path.join(folder, 'a.txt');
    fs.writeFileSync(file, 'one\n');
    const swapFolder = path.join(folder, 'XDG_STATE_HOME', 'nvim', 'swap');
    fs.mkdirSync(swapFolder, { recursive: true });
    // Without env, Neovim gets the folders of the test before on Linux: afterEach replaces process.env.
    const left = spawnSync(nvim, ['--headless', '--clean', '-c', `set directory=${swapFolder}//`, '-c', 'call setline(1, "lost")', '-c', 'preserve', '-c', 'call v:lua.vim.uv.kill(getpid(), "sigkill")', file], { env: process.env });
    expect(left.signal).toBe('SIGKILL');
    expect(fs.readdirSync(swapFolder)).toHaveLength(1);
    await startServer();
    // Tall enough for the whole message, or Neovim pages it before it asks.
    expect(await open(file, { rows: 80 })).toMatchObject({ status: 200 });
    await waitFor(screen, (text) => text.includes('(E)dit anyway'), 'the prompt');
    expect(events).toEqual([]);
    await type('e');
    await ready();
  }, 20_000);

  it('refuses a path that is not absolute or could carry a command', async () => {
    await startServer();
    for (const file of ['a.txt', '/tmp/a\n!touch b']) {
      expect(await open(file)).toMatchObject({ status: 400, body: { code: 'NEOVIM_INVALID_REQUEST' } });
    }
    expect(await open(path.join(folder, 'a.txt'), { sessionId: 'term-1' })).toMatchObject({ status: 400 });
  });
});

describe.skipIf(!nvim)('Neovim session', () => {
  let a;
  let b;
  beforeEach(async () => {
    a = path.join(folder, 'a.txt');
    b = path.join(folder, 'b %#|.txt');
    fs.writeFileSync(a, 'one\n');
    fs.writeFileSync(b, 'two\n');
    await startServer();
    expect(await open(a)).toMatchObject({ status: 200 });
    await ready();
    // An Escape typed before Neovim read the terminal's startup replies merges with them and is lost.
    await waitFor(screen, (text) => text.includes('one'), 'the first screen');
  });

  // Neovim reads a key within 50 ms of Escape as Alt plus that key. The ruler shows column 4 only once
  // Escape was handled; a missing "-- INSERT --" can also mean a screen that is still being drawn.
  const insertMine = async () => {
    await type('ggOmine\u001b');
    await waitFor(screen, (text) => text.includes('mine') && /\b1,4\b/.test(text), 'normal mode');
  };

  // Keys and file requests reach Neovim on separate connections, so wait until it ran the command.
  const throwOn = async (events) => {
    await type(`:execute 'autocmd ${events} * throw "no"' | set statusline=plugin\\ ready\\ %l,%c\r`);
    await waitFor(screen, (text) => text.includes('plugin ready'), 'the plugin');
  };

  it('follows the terminal size although the client offers to report it as input', async () => {
    const report = path.join(folder, 'columns');
    await type('\u001b[?2048;2$y');
    await type(':set statusline=offer\\ handled\r');
    await waitFor(screen, (text) => text.includes('offer handled'), 'the handled offer');
    expect(await post('/api/terminal/nvim-test/resize', { cols: 60, rows: 20 })).toMatchObject({ status: 200 });
    await waitFor(async () => {
      await type(`:call writefile([&columns], "${report}")\r`);
      return fs.existsSync(report) ? fs.readFileSync(report, 'utf8') : '';
    }, (columns) => columns === '60\n', 'the new width');
  }, 20_000);

  it('stays out of the terminal listing', () => {
    expect(terminal.listTerminals()).toEqual([]);
    expect(terminal.readTerminal('nvim-test')).toBeNull();
  });

  it('reports unsaved text, keeps it across a file switch and saves it', async () => {
    await insertMine();
    expect((await unsaved((files) => files.length === 1, 'unsaved text')).unsaved).toEqual([{ path: a, conflict: false }]);
    expect(terminal.hasProgramWork()).toBe(true);
    await open(b);
    expect((await state()).unsaved).toEqual([{ path: a, conflict: false }]);
    expect(await command({ t: 'save', path: a })).toMatchObject({ status: 200 });
    expect(fs.readFileSync(a, 'utf8')).toBe('mine\none\n');
    await unsaved((files) => files.length === 0, 'the saved state');
  });

  it('reloads an unchanged buffer after an outside edit', async () => {
    fs.writeFileSync(a, 'agent wrote more\n');
    await waitFor(screen, (text) => text.includes('agent wrote more'), 'the reload');
    await type('Atail\u001b');
    await unsaved((files) => files.length === 1, 'the edit');
    expect(await command({ t: 'save', path: a })).toMatchObject({ status: 200 });
    expect(fs.readFileSync(a, 'utf8')).toBe('agent wrote moretail\n');
  });

  it('keeps both versions of a file an agent changed under unsaved text', async () => {
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    fs.writeFileSync(a, 'agent wrote more\n');
    expect(await command({ t: 'save', path: a })).toMatchObject({ status: 409, body: { code: 'NEOVIM_CONFLICT' } });
    await unsaved((files) => files[0]?.conflict === true, 'the conflict');
    expect(fs.readFileSync(a, 'utf8')).toBe('agent wrote more\n');
    expect(await command({ t: 'compare', path: a })).toMatchObject({ status: 200 });
    expect(await command({ t: 'save', path: a, overwrite: true })).toMatchObject({ status: 200 });
    expect(fs.readFileSync(a, 'utf8')).toBe('mine\none\n');
  });

  it('loads the disk version when asked', async () => {
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    fs.writeFileSync(a, 'agent wrote more\n');
    expect(await command({ t: 'reload', path: a })).toMatchObject({ status: 200 });
    await unsaved((files) => files.length === 0, 'the reload');
    expect(fs.readFileSync(a, 'utf8')).toBe('agent wrote more\n');
  });

  it('refuses to close unsaved text until told to discard it', async () => {
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    expect(await command({ t: 'close', path: a })).toMatchObject({ status: 409 });
    expect(await command({ t: 'close', path: a, discard: true })).toMatchObject({ status: 200 });
    await unsaved((files) => files.length === 0, 'the close');
    expect(fs.readFileSync(a, 'utf8')).toBe('one\n');
  });

  it('carries unsaved text to the new name of a moved file', async () => {
    const moved = path.join(folder, 'moved.txt');
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    fs.renameSync(a, moved);
    expect(await command({ t: 'move', path: a, to: moved })).toMatchObject({ status: 200 });
    expect((await unsaved((files) => files[0]?.path === moved, 'the new name')).unsaved).toEqual([{ path: moved, conflict: false }]);
    expect(await command({ t: 'save', path: moved })).toMatchObject({ status: 200 });
    expect(fs.readFileSync(moved, 'utf8')).toBe('mine\none\n');
    expect(fs.existsSync(a)).toBe(false);
  });

  it('carries unsaved text along when the folder around the file is renamed', async () => {
    fs.mkdirSync(path.join(folder, 'src'));
    const inside = path.join(folder, 'src', 'c.txt');
    const moved = path.join(folder, 'lib', 'c.txt');
    fs.writeFileSync(inside, 'three\n');
    await open(inside);
    await waitFor(state, (current) => current.path === inside, 'the opened file');
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    fs.renameSync(path.join(folder, 'src'), path.join(folder, 'lib'));
    expect(await command({ t: 'move', path: path.join(folder, 'src'), to: path.join(folder, 'lib') })).toMatchObject({ status: 200 });
    await unsaved((files) => files[0]?.path === moved, 'the new name');
    expect(await command({ t: 'save', path: moved })).toMatchObject({ status: 200 });
    expect(fs.readFileSync(moved, 'utf8')).toBe('mine\nthree\n');
  });

  it('never runs a command later that it refused while Neovim waited for a key', async () => {
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    await type('r');
    await waitFor(screen, (text) => text.includes('\u001b[4 q'), 'the pending key');
    expect(await command({ t: 'close', path: a, discard: true })).toMatchObject({ status: 409, body: { code: 'NEOVIM_BUSY' } });
    await type('\u001b');
    expect(await command({ t: 'save', path: a })).toMatchObject({ status: 200 });
    expect(fs.readFileSync(a, 'utf8')).toBe('mine\none\n');
  }, 20_000);

  it('keeps the conflict of a file that is renamed', async () => {
    const moved = path.join(folder, 'moved.txt');
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    fs.writeFileSync(a, 'agent wrote more\n');
    await unsaved((files) => files[0]?.conflict === true, 'the conflict');
    fs.renameSync(a, moved);
    expect(await command({ t: 'move', path: a, to: moved })).toMatchObject({ status: 200 });
    expect((await unsaved((files) => files[0]?.path === moved, 'the new name')).unsaved).toEqual([{ path: moved, conflict: true }]);
    expect(await command({ t: 'save', path: moved })).toMatchObject({ status: 409, body: { code: 'NEOVIM_CONFLICT' } });
    expect(fs.readFileSync(moved, 'utf8')).toBe('agent wrote more\n');
  });

  it('finds the conflict of a file that changed right before it was renamed', async () => {
    const moved = path.join(folder, 'moved.txt');
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    fs.writeFileSync(a, 'agent wrote more\n');
    fs.renameSync(a, moved);
    expect(await command({ t: 'move', path: a, to: moved })).toMatchObject({ status: 200 });
    expect(await command({ t: 'save', path: moved })).toMatchObject({ status: 409, body: { code: 'NEOVIM_CONFLICT' } });
    expect(fs.readFileSync(moved, 'utf8')).toBe('agent wrote more\n');
  });

  it('gives one new window the Neovim a closed window left, and never one still on screen', async () => {
    const { WebSocket } = await import('ws');
    const { createTerminalWsControlFrame } = await import('../terminal/terminal-ws-protocol.js');
    const socket = new WebSocket(`${base.replace('http', 'ws')}/api/terminal/ws`);
    await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject); });
    socket.send(createTerminalWsControlFrame({ t: 'attach', v: 3, s: 'nvim-test' }));
    await waitFor(() => terminal.isAttached('nvim-test'), Boolean, 'the first window');
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    expect((await open(b, { sessionId: 'nvim-second' })).body.state.unsaved).toEqual([]);
    socket.close();
    await waitFor(() => terminal.isAttached('nvim-test'), (attached) => !attached, 'the window to close');

    const windows = await Promise.all(['nvim-third', 'nvim-fourth'].map((sessionId) => open(b, { sessionId })));
    expect(windows.map(({ body }) => body.sessionId)).toEqual(['nvim-third', 'nvim-fourth']);
    expect(windows.map(({ body }) => body.state.unsaved.length).sort()).toEqual([0, 1]);

    expect(await command({ t: 'save', path: a })).toMatchObject({ status: 404 });
    const asleep = new WebSocket(`${base.replace('http', 'ws')}/api/terminal/ws`);
    await new Promise((resolve, reject) => { asleep.once('open', resolve); asleep.once('error', reject); });
    const refused = new Promise((resolve) => asleep.on('message', (raw) => {
      const frame = readTerminalWsControlFrame(raw);
      if (frame?.t === 'error') resolve(frame);
    }));
    asleep.send(createTerminalWsControlFrame({ t: 'attach', v: 3, s: 'nvim-test' }));
    expect(await refused).toMatchObject({ code: 'SESSION_NOT_FOUND', fatal: true });
    asleep.close();
  });

  it('leaves the command-line window to open a file', async () => {
    await type('q:');
    await waitFor(screen, (text) => text.includes('[Command Line]'), 'the command-line window');
    const opened = await open(b);
    await waitFor(state, (current) => current.path === b, 'the opened file');
    expect((await state()).failedOpen?.id).not.toBe(opened.body.openId);
    await insertMine();
    expect((await unsaved((files) => files.length === 1, 'unsaved text')).unsaved[0].path).toBe(b);
  });

  it('reports a file Neovim could not open', async () => {
    await throwOn('BufReadPre');
    const opened = await open(b);
    const failed = await waitFor(state, (current) => current.failedOpen?.id === opened.body.openId, 'the failure');
    expect(failed.failedOpen.error).not.toBe('');
    const retried = await open(b);
    await waitFor(state, (current) => current.failedOpen?.id === retried.body.openId, 'the second failure');
  });

  it('shows a file that did open although a plugin threw while it loaded', async () => {
    await throwOn('BufReadPost,BufEnter');
    const opened = await open(b);
    const shown = await waitFor(state, (current) => current.path === b || current.failedOpen?.id === opened.body.openId, 'the opened file');
    expect(shown).toMatchObject({ path: b, failedOpen: null });
    await insertMine();
    expect((await unsaved((files) => files.length === 1, 'unsaved text')).unsaved[0].path).toBe(b);
  });

  it('carries unsaved text to the new name although a plugin throws', async () => {
    const moved = path.join(folder, 'moved.txt');
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    await open(b);
    await waitFor(state, (current) => current.path === b, 'the opened file');
    await throwOn('BufReadPost,BufEnter');
    fs.renameSync(a, moved);
    expect(await command({ t: 'move', path: a, to: moved })).toMatchObject({ status: 200 });
    expect((await unsaved((files) => files[0]?.path === moved, 'the new name')).unsaved).toEqual([{ path: moved, conflict: false }]);
    expect(await command({ t: 'save', path: moved })).toMatchObject({ status: 200 });
    expect(fs.readFileSync(moved, 'utf8')).toBe('mine\none\n');
  });

  it('keeps unsaved text when a linked folder around the file is renamed', async () => {
    fs.mkdirSync(path.join(folder, 'real'));
    fs.writeFileSync(path.join(folder, 'real', 'c.txt'), 'three\n');
    fs.symlinkSync(path.join(folder, 'real'), path.join(folder, 'link'));
    const inside = path.join(folder, 'link', 'c.txt');
    const moved = path.join(folder, 'renamed', 'c.txt');
    await open(inside);
    await waitFor(state, (current) => current.path === inside, 'the opened file');
    await insertMine();
    await unsaved((files) => files.length === 1, 'unsaved text');
    fs.renameSync(path.join(folder, 'link'), path.join(folder, 'renamed'));
    expect(await command({ t: 'move', path: path.join(folder, 'link'), to: path.join(folder, 'renamed') })).toMatchObject({ status: 200 });
    expect((await unsaved((files) => files[0]?.path === moved, 'the new name')).unsaved).toEqual([{ path: moved, conflict: false }]);
    expect(await command({ t: 'save', path: moved })).toMatchObject({ status: 200 });
    expect(fs.readFileSync(path.join(folder, 'real', 'c.txt'), 'utf8')).toBe('mine\nthree\n');
  });

  it.skipIf(!ignoresCase).each([
    { text: 'unsaved', plugin: '' },
    { text: 'saved', plugin: '' },
    { text: 'unsaved', plugin: 'BufReadPre' },
    { text: 'unsaved', plugin: 'BufReadPost' },
    { text: 'unsaved', plugin: 'BufFilePre' },
  ])('keeps a rename that only changes case ($text text, plugin error: "$plugin")', async ({ text, plugin }) => {
    const moved = path.join(folder, 'A.txt');
    if (text === 'unsaved') {
      await insertMine();
      await unsaved((files) => files.length === 1, 'unsaved text');
    }
    if (plugin) await throwOn(plugin);
    fs.renameSync(a, moved);
    expect(await command({ t: 'move', path: a, to: moved })).toMatchObject({ status: 200 });
    if (text === 'saved') await insertMine();
    expect((await unsaved((files) => files[0]?.path === moved, 'the new name')).unsaved).toEqual([{ path: moved, conflict: false }]);
    await type(':w\r');
    await waitFor(() => fs.readFileSync(moved, 'utf8'), (content) => content === 'mine\none\n', 'the saved file');
    expect(fs.readdirSync(folder).filter((name) => /^a\.txt$/i.test(name))).toEqual(['A.txt']);
  });

  it.skipIf(!ignoresCase)('keeps syntax colors after a rename that only changes case', async () => {
    const code = path.join(folder, 'code.lua');
    const moved = path.join(folder, 'Code.lua');
    fs.writeFileSync(code, 'local one = 1\n');
    await open(code);
    await waitFor(state, (current) => current.path === code, 'the opened file');
    await type(':set statusline=%t-%{luaeval(\'vim.treesitter.highlighter.active[vim.api.nvim_get_current_buf()]~=nil\')}\r');
    await waitFor(screen, (text) => text.includes('code.lua-v:true'), 'the colors');
    fs.renameSync(code, moved);
    expect(await command({ t: 'move', path: code, to: moved })).toMatchObject({ status: 200 });
    await waitFor(screen, (text) => text.includes('Code.lua-v:true'), 'the colors after the rename');
  });

  it('reports a closed file that a plugin error kept from being read again', async () => {
    await open(b);
    await waitFor(state, (current) => current.path === b, 'the opened file');
    await type(':execute \'autocmd BufReadPre * throw "no"\' | bdelete\r');
    await waitFor(state, (current) => current.path === a, 'the closed file');
    const opened = await open(b);
    const settled = await waitFor(state, (current) => current.path === b || current.failedOpen !== null, 'the result');
    expect(settled.failedOpen?.id).toBe(opened.body.openId);
  });

  it('reports unsaved text in a buffer that is not on screen', async () => {
    await open(b);
    await waitFor(state, (current) => current.path === b, 'the opened file');
    await insertMine();
    await unsaved((files) => files.length === 1, 'the first unsaved text');
    await type(`:call setbufline(bufnr("${a}"), 1, "script")\r`);
    await unsaved((files) => files.some((file) => file.path === a), 'the hidden buffer');
  });

  it('reports a file the user opened inside Neovim, but not one OpenChamber opened', async () => {
    const c = path.join(folder, 'c.txt');
    fs.writeFileSync(c, 'three\n');
    await open(b);
    await waitFor(state, (current) => current.path === b, 'the opened file');
    expect((await state()).entered).toBe(0);
    await type(`:e ${c}\r`);
    expect(await waitFor(state, (current) => current.entered === 1, 'the entered file')).toMatchObject({ path: c });
  });

  it('ends with the process, removes its socket folder and starts again', async () => {
    const leftovers = () => fs.readdirSync(os.tmpdir()).filter((name) => /^oc-nvim-(?!test-)/.test(name));
    await type(':qa!\r');
    await waitFor(state, (current) => !current.running, 'the exit');
    await waitFor(leftovers, (names) => names.length === 0, 'the cleanup');
    expect(await command({ t: 'save', path: a })).toMatchObject({ status: 404 });
    expect(await open(a)).toMatchObject({ status: 200, body: { state: { running: true } } });
  });
});
