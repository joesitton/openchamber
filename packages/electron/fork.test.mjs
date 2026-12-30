import assert from 'node:assert/strict';
import { test } from 'bun:test';
import { startBackgroundDesktopUpdateDownload, tryInstallUpdateOnQuit } from './auto-update.mjs';
import { autoUpdater, showsUpdateMenuItem } from './fork.mjs';
import { installDownloadedDesktopUpdate } from './update-install.mjs';
import { checkForDesktopUpdate, downloadPendingDesktopUpdate } from './updater-check.mjs';

const REFUSED = /does not install official OpenChamber releases/;
const log = { info() {}, warn() {}, error() {} };
const pending = (extra = {}) => ({ pendingUpdate: { version: '99.0.0', electronUpdate: {}, ...extra } });
const context = (state) => ({
  app: { isPackaged: true }, autoUpdater, state, log,
  readAutoUpdateEnabled: () => true, isLinuxPackageInstall: () => false, platform: 'darwin',
});

test('a check never offers an official release', async () => {
  assert.equal(showsUpdateMenuItem, false);
  const result = await checkForDesktopUpdate({ autoUpdater, currentVersion: '1.0.0', pendingUpdate: null });
  assert.equal(result.available, false);
  assert.equal(result.pendingUpdate, null);
});

test('a download is refused, also in the background', async () => {
  const state = pending();
  await assert.rejects(downloadPendingDesktopUpdate({ autoUpdater, state }), REFUSED);
  const events = [];
  await startBackgroundDesktopUpdateDownload({ ...context(state), onTransfer: (event) => events.push(event.status) });
  assert.deepEqual(events, ['downloading', 'failed']);
  assert.notEqual(state.pendingUpdate.downloaded, true);
});

test('quitting never installs an update left behind as downloaded', () => {
  const state = pending({ downloaded: true });
  assert.equal(tryInstallUpdateOnQuit({ ...context(state), onFallbackExit() {} }), false);
  assert.equal(state.installingUpdate, false);
});

test('restarting into an update is refused and returns to this build', async () => {
  const quits = [];
  await assert.rejects(installDownloadedDesktopUpdate({
    ...context(pending({ downloaded: true })),
    systemShutdown: { isActive: () => false },
    shutdownBackgroundServices: async () => {},
    installLinuxPackage: async () => {},
    readLinuxPackageType: () => '',
    performConfirmedQuit: async (options) => { quits.push(options); },
  }), REFUSED);
  assert.deepEqual(quits, [{ relaunch: true }]);
});
