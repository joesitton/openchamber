import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const cli = fileURLToPath(new URL('../../../bin/cli.js', import.meta.url));
let root;
let env;

const reservePort = async () => {
  const listener = net.createServer();
  await new Promise((resolve, reject) => { listener.once('error', reject).listen(0, '127.0.0.1', resolve); });
  const { port } = listener.address();
  await new Promise((resolve) => { listener.close(resolve); });
  return port;
};

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-fork-wiring-'));
  for (const folder of ['home', 'config', 'data', 'cache', 'state', 'openchamber', 'bin']) fs.mkdirSync(path.join(root, folder));
  const inherited = Object.entries(process.env)
    .filter(([name]) => !/^(OPENCHAMBER_|OPENCODE_|XDG_|GIT_|NODE_OPTIONS$|BUN_INSTALL|npm_|VITEST)/i.test(name));
  // An empty PATH and dead addresses: if the block were gone, nothing here could install a release.
  env = {
    ...Object.fromEntries(inherited),
    PATH: path.join(root, 'bin'),
    HOME: path.join(root, 'home'),
    USERPROFILE: path.join(root, 'home'),
    XDG_CONFIG_HOME: path.join(root, 'config'),
    XDG_DATA_HOME: path.join(root, 'data'),
    XDG_CACHE_HOME: path.join(root, 'cache'),
    XDG_STATE_HOME: path.join(root, 'state'),
    OPENCHAMBER_DATA_DIR: path.join(root, 'openchamber'),
    OPENCHAMBER_UPDATE_API_URL: 'http://127.0.0.1:9/',
    npm_config_registry: 'http://127.0.0.1:9/',
    OPENCHAMBER_RELAY_HOST: 'off',
    OPENCODE_BINARY: process.execPath,
    OPENCODE_HOST: 'http://127.0.0.1:9',
    OPENCODE_SKIP_START: 'true',
  };
});

afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

describe('the official update block is connected', () => {
  it('to the update command', () => {
    const result = spawnSync(process.execPath, [cli, 'update'], { env, cwd: root, encoding: 'utf8', timeout: 20_000, windowsHide: true });
    expect(`${result.stdout}${result.stderr}`).toContain('does not install official OpenChamber releases');
    expect(result.status).toBe(1);
  });

  it('to the running server', async () => {
    const port = await reservePort();
    let output = '';
    const server = spawn(process.execPath, [cli, 'serve', '--foreground', '--api-only', '--host', '127.0.0.1', '--port', String(port)], {
      env, cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    const exited = new Promise((resolve) => { server.once('exit', resolve); });
    for (const stream of [server.stdout, server.stderr]) stream.on('data', (chunk) => { output += chunk; });
    try {
      const origin = `http://127.0.0.1:${port}`;
      await expect.poll(() => {
        if (server.exitCode !== null) throw new Error(`The server stopped early:\n${output}`);
        return fetch(`${origin}/health`).then((response) => response.ok, () => false);
      }, { timeout: 25_000, interval: 100 }).toBe(true);
      const response = await fetch(`${origin}/api/openchamber/update-install`, { method: 'POST' });
      expect(response.status, output).toBe(409);
      expect((await response.json()).code).toBe('FORK_BUILD');
    } finally {
      server.kill('SIGKILL');
      await exited;
    }
  });
});
