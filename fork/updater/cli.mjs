// Commands: setup, run, rollback, status, remove. See fork/README.md.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import { createMac } from './mac.mjs';
import { ConnectionError, createUpdater } from './updater.mjs';

const REPO = 'joesitton/openchamber';
const LABEL = 'com.joesitton.openchamber-fork-updater';
const home = os.homedir();
const app = path.join(home, 'Applications', 'OpenChamber.app');
const dataDir = path.join(home, 'Library', 'Application Support', 'OpenChamber Fork Updater');
const installedCode = path.join(dataDir, 'bin');
const agentPlist = path.join(home, 'Library', 'LaunchAgents', `${LABEL}.plist`);
const logFile = path.join(home, 'Library', 'Logs', 'OpenChamber', 'fork-updater.log');

const log = (message) => console.log(`${new Date().toISOString()} ${message}`);

const request = async (url, minutes) => {
  let response;
  try {
    response = await fetch(url, { headers: { 'User-Agent': 'fork-updater' }, signal: AbortSignal.timeout(minutes * 60_000) });
  } catch (error) {
    throw new ConnectionError(`Could not reach GitHub: ${error.message}`);
  }
  if (!response.ok) throw new ConnectionError(`GitHub answered ${response.status} for ${url}`);
  return response;
};

const github = {
  listReleases: async () => {
    const releases = await (await request(`https://api.github.com/repos/${REPO}/releases?per_page=30`, 1)).json();
    return releases.filter(({ draft }) => !draft).map(({ tag_name: tag, assets }) => ({
      tag,
      files: assets.filter(({ state }) => state === 'uploaded').map(({ name }) => name),
    }));
  },
  download: async (tag, name, target) => {
    const response = await request(`https://github.com/${REPO}/releases/download/${tag}/${name}`, 30);
    try {
      await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(target));
    } catch (error) {
      throw new ConnectionError(`Downloading ${name} stopped: ${error.message}`);
    }
  },
};

const mac = createMac({ dataDir });
const updater = createUpdater({ app, dataDir, github, mac, log });

const xml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const plist = () => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/env</string>
    <string>node</string>
    <string>${xml(path.join(installedCode, 'cli.mjs'))}</string>
    <string>run</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>StartInterval</key>
  <integer>300</integer>
  <key>ProcessType</key>
  <string>Background</string>
  <key>StandardOutPath</key>
  <string>${xml(logFile)}</string>
  <key>StandardErrorPath</key>
  <string>${xml(logFile)}</string>
</dict>
</plist>
`;

const domain = `gui/${process.getuid()}`;
const unload = () => spawnSync('/bin/launchctl', ['bootout', `${domain}/${LABEL}`]);

const commands = {
  // Copies the code, so nothing a later sync brings into a checkout runs here.
  setup: () => {
    for (const tool of ['node', 'gh']) {
      if (!fs.existsSync(`/opt/homebrew/bin/${tool}`)) throw new Error(`The background job needs /opt/homebrew/bin/${tool}`);
    }
    unload();
    fs.mkdirSync(installedCode, { recursive: true });
    for (const name of ['cli.mjs', 'mac.mjs', 'updater.mjs']) {
      fs.copyFileSync(path.join(import.meta.dirname, name), path.join(installedCode, name));
    }
    if (mac.createIdentity()) log('Created the signing certificate');
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    fs.writeFileSync(agentPlist, plist());
    execFileSync('/bin/launchctl', ['bootstrap', domain, agentPlist]);
    log(`The updater runs every 5 minutes. Log: ${logFile}`);
  },
  run: () => updater.run(),
  rollback: () => updater.rollback(),
  status: () => console.log(JSON.stringify(updater.status(), null, 2)),
  // Keeps the certificate and the previous app; deleting dataDir removes them.
  remove: () => {
    unload();
    fs.rmSync(agentPlist, { force: true });
    log(`Removed the background job. Its files stay in ${dataDir}`);
  },
};

const main = async () => {
  const name = process.argv[2];
  if (!Object.hasOwn(commands, name ?? '')) {
    console.error(`Usage: node ${path.relative(process.cwd(), import.meta.filename)} ${Object.keys(commands).join('|')}`);
    return 2;
  }
  // One at a time: a rollback must not meet the background job halfway.
  if (name !== 'status' && !process.env.FORK_UPDATER_LOCKED) {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const { status, error } = spawnSync('/usr/bin/lockf', ['-k', '-t', name === 'run' ? '0' : '60', path.join(dataDir, 'lock'), process.execPath, import.meta.filename, name], {
      stdio: 'inherit',
      env: { ...process.env, FORK_UPDATER_LOCKED: '1' },
    });
    if (error) throw error;
    return status ?? 1;
  }
  await commands[name]();
  return 0;
};

try {
  process.exitCode = await main();
} catch (error) {
  log(`Failed: ${error.message}`);
  process.exitCode = 1;
}
