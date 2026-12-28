import { EventEmitter } from 'node:events';
import updaterPkg from 'electron-updater';
import { OFFICIAL_INSTALL_ERROR, OFFICIAL_INSTALLS_BLOCKED } from '@openchamber/web/server/lib/fork/identity.js';

class BlockedUpdater extends EventEmitter {
  setFeedURL() {
    this.logger?.info?.('[electron] official updates are off in this fork build');
  }

  async checkForUpdates() {
    return { isUpdateAvailable: false, updateInfo: null };
  }

  async downloadUpdate() {
    throw new Error(OFFICIAL_INSTALL_ERROR);
  }

  quitAndInstall() {
    throw new Error(OFFICIAL_INSTALL_ERROR);
  }
}

export const autoUpdater = OFFICIAL_INSTALLS_BLOCKED ? new BlockedUpdater() : updaterPkg.autoUpdater;

export const showsUpdateMenuItem = !OFFICIAL_INSTALLS_BLOCKED;

export const upstreamLabel = (label) => `${label} (OpenChamber)`;
