import type fsModule from 'node:fs/promises';
import type pathModule from 'node:path';
import type { PreferenceFields } from './settings-files.js';
import { parsePreferencesDocument } from './settings-files.js';
import type { createSettingsFileState } from './settings-file-state.js';
import { backupHiddenLegacyProfile } from './settings-legacy-profile-backup.js';
import { withSettingsRecoveryLock } from './settings-lock.js';
import { publishSettingsFile } from './settings-publication.js';
import { cleanupOrphanedSettingsTempFiles } from './settings-temp-cleanup.js';

export const createSettingsFolderUpkeep = ({ settingsFilePath, preferencesFilePath, settingsFileState, fsPromises, path, replaceFile, flushToDisk }: {
  settingsFilePath: string;
  preferencesFilePath: string;
  settingsFileState: ReturnType<typeof createSettingsFileState>;
  fsPromises: Pick<typeof fsModule, 'readFile' | 'writeFile' | 'open' | 'mkdir' | 'readdir' | 'rename' | 'rm' | 'realpath' | 'lstat' | 'readlink' | 'chmod'>;
  path: Pick<typeof pathModule, 'join' | 'dirname' | 'basename'>;
  replaceFile: (source: string, target: string) => Promise<void>;
  flushToDisk: (filePath: string) => Promise<void>;
}) => {
  const copyForkProfile = (fields: PreferenceFields) => (
    settingsFileState.saveForkProfile(fields, (filePath, text) => publishSettingsFile(filePath, text, { fsPromises, replaceFile }))
  );

  const beforeWrite = async (source: 'settings' | 'preferences' | null, text: string) => {
    if (source === 'settings') await backupHiddenLegacyProfile({ fsPromises, path, settingsFilePath, settingsFileState, replaceFile, flushToDisk }, text);
    if (source !== 'preferences') return;
    const parsed = parsePreferencesDocument(text);
    if (parsed.ok) await copyForkProfile(parsed.fields);
  };

  const beforeFirstRead = async () => {
    await cleanupOrphanedSettingsTempFiles({ fsPromises, path, settingsFilePath, preferencesFilePath });
    try {
      await withSettingsRecoveryLock(settingsFilePath, async () => {
        const preferences = await settingsFileState.readForWrite('preferences');
        if (preferences.status === 'ok') await copyForkProfile(preferences.document);
      });
    } catch (error) {
      console.warn('Failed to copy the fork settings:', error);
    }
  };

  return { beforeWrite, beforeFirstRead };
};
