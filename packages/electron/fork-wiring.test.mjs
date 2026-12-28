import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { installNativeElectron } from './test-support/native-electron.mjs';

const directory = mkdtempSync(path.join(os.tmpdir(), 'oc-fork-wiring-'));
const cwd = process.cwd();
process.env.OPENCHAMBER_DATA_DIR = directory;
Object.defineProperty(process, 'resourcesPath', { value: directory, configurable: true });

const { handlers, electron } = installNativeElectron({ directory });
const menus = [];
electron.Menu.buildFromTemplate = (template) => { menus.push(template); return {}; };

const officialCalls = [];
globalThis.officialUpdaterCalls = officialCalls;
const officialUpdater = `
  import { EventEmitter } from 'node:events';
  const release = { isUpdateAvailable: true, updateInfo: { version: '99.0.0' } };
  const autoUpdater = Object.assign(new EventEmitter(), {
    setFeedURL() {},
    checkForUpdates: async () => { globalThis.officialUpdaterCalls.push('check'); return release; },
    downloadUpdate: async () => { globalThis.officialUpdaterCalls.push('download'); return []; },
    quitAndInstall() { globalThis.officialUpdaterCalls.push('install'); },
  });
  export { autoUpdater };
  export default { autoUpdater };
`;
registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === 'electron-updater'
    ? { url: `data:text/javascript,${encodeURIComponent(officialUpdater)}`, shortCircuit: true }
    : nextResolve(specifier, context)),
});
await import('../web/scripts/register-server-sources.mjs');
await import('./main.mjs');

const invoke = (command, args) => handlers.get('openchamber:invoke')(
  { sender: { getURL: () => 'openchamber-ui://app/' } }, command, args,
);

test.after(() => {
  process.chdir(cwd);
  rmSync(directory, { recursive: true, force: true });
});

test('the desktop app checks with the blocked updater, never the official one', async () => {
  const result = await invoke('desktop_check_for_updates');
  assert.equal(result.available, false);
  await assert.rejects(invoke('desktop_download_and_install_update'), /No pending update/);
  assert.deepEqual(officialCalls, []);
});

test('the app menu offers no update and names OpenChamber on report links', async () => {
  await invoke('desktop_set_menu_shortcuts', { shortcuts: { zoom_in: 'mod+9' } });
  const labels = menus.flat().flatMap((menu) => (Array.isArray(menu.submenu) ? menu.submenu : [])).map((item) => item.label);
  assert.ok(labels.includes('Report a Bug (OpenChamber)'));
  assert.ok(labels.includes('Suggest a Feature (OpenChamber)'));
  assert.ok(!labels.includes('Check for Updates'));
});
