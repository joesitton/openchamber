import crypto from 'node:crypto';
import fsPromises from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSettingsRuntime } from './settings-runtime.js';

let directory;
beforeEach(async () => { directory = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'oc-settings-other-builds-')); });
afterEach(async () => { await fsPromises.rm(directory, { recursive: true, force: true }); });

const settingsFile = () => path.join(directory, 'settings.json');
const preferencesFile = () => path.join(directory, 'preferences.json');
const readJson = async (file) => JSON.parse(await fsPromises.readFile(file, 'utf8'));
const storedFields = async () => (await readJson(preferencesFile())).fields;

const startFork = () => createSettingsRuntime({
  fsPromises, path, crypto, SETTINGS_FILE_PATH: settingsFile(),
  sanitizeProjects: (projects) => (Array.isArray(projects) ? projects : []),
  sanitizeSettingsUpdate: (settings) => settings,
  mergePersistedSettings: (current, changes) => ({ ...current, ...changes }),
  normalizeSettingsPaths: (settings) => ({ settings, changed: false }),
  normalizeStringArray: (values) => (Array.isArray(values) ? values : []),
  formatSettingsResponse: (settings) => settings,
  resolveDirectoryCandidate: (value) => value,
  normalizeManagedRemoteTunnelHostname: (value) => value,
  normalizeManagedRemoteTunnelPresets: (value) => value,
  normalizeManagedRemoteTunnelPresetTokens: (value) => value,
  syncManagedRemoteTunnelConfigWithPresets: async () => {},
  upsertManagedRemoteTunnelToken: async () => {},
});

// What a save by an official build leaves behind: preferences.json without the keys its registry lacks,
// settings.json with the base copy it does not recognise. Checked against upstream's own code.
const officialSave = async (changes = { enterToSend: true }) => {
  const forkOnly = ['fileEditorProgram', 'mainBuddyKind', 'buddySize', 'sidebarFlatList'];
  const fields = Object.fromEntries(Object.entries(await storedFields()).filter(([key]) => !forkOnly.includes(key)));
  for (const [key, value] of Object.entries(changes)) fields[key] = { value, updatedAt: Date.now() };
  await fsPromises.writeFile(preferencesFile(), JSON.stringify({ version: 1, fields }));
  await fsPromises.writeFile(settingsFile(), JSON.stringify({ ...await readJson(settingsFile()), ...changes }));
};

describe('keys this build does not know', () => {
  const unknown = {
    laterPlainSetting: { value: 'kept', updatedAt: 5 },
    laterSurfaceSetting: { updatedAt: 0, surfaces: { mobile: { value: true, updatedAt: 6 } } },
  };
  const seedUnknown = async () => {
    await fsPromises.writeFile(settingsFile(), '{}');
    await fsPromises.writeFile(preferencesFile(), JSON.stringify({ version: 1, fields: { themeId: { value: 'nord', updatedAt: 1 }, ...unknown } }));
  };

  it('stay in preferences.json through a save, a migration and a feature write', async () => {
    await seedUnknown();
    const runtime = startFork();
    await runtime.readSettingsFromDiskMigrated();
    expect(await storedFields()).toMatchObject(unknown);
    await runtime.persistSettings({ themeId: 'dracula' }, { surface: 'desktop' });
    await runtime.updateSettingsFromDisk((settings) => ({ ...settings, defaultAgent: 'build' }));
    expect(await storedFields()).toMatchObject(unknown);
  });

  it('never reach a client or the shared settings.json', async () => {
    await seedUnknown();
    const runtime = startFork();
    await runtime.persistSettings({ themeId: 'dracula' }, { surface: 'mobile' });
    for (const document of [await runtime.readSettingsFromDisk({ surface: 'mobile' }), await readJson(settingsFile())]) {
      expect(document).not.toHaveProperty('laterPlainSetting');
      expect(document).not.toHaveProperty('laterSurfaceSetting');
    }
  });

  it('that were removed from the app on purpose are dropped by the next save', async () => {
    await fsPromises.writeFile(settingsFile(), '{}');
    await fsPromises.writeFile(preferencesFile(), JSON.stringify({ version: 1, fields: {
      streamingSmoothFollowEnabled: { updatedAt: 0, surfaces: { desktop: { value: true, updatedAt: 2 } } },
      streamingAutoFollowEnabled: { updatedAt: 0, surfaces: { desktop: { value: true, updatedAt: 2 } } },
      showLiveActivityPreview: { value: true, updatedAt: 2 },
    } }));
    await startFork().persistSettings({ themeId: 'dracula' }, { surface: 'desktop' });
    expect(Object.keys(await storedFields())).toEqual(['themeId']);
  });
});

describe('fork settings after an official build saved', () => {
  const read = async (surface = 'desktop') => startFork().readSettingsFromDisk({ surface });

  it('come back on the next start, per surface too', async () => {
    await startFork().persistSettings({ fileEditorProgram: 'neovim', buddySize: 'large', sidebarFlatList: true }, { surface: 'desktop' });
    await officialSave();
    expect(await read()).toMatchObject({ fileEditorProgram: 'neovim', buddySize: 'large', sidebarFlatList: true, enterToSend: true });
    expect(await read('mobile')).not.toHaveProperty('buddySize');
    await startFork().persistSettings({ themeId: 'dracula' }, { surface: 'desktop' });
    expect((await storedFields()).buddySize.surfaces.desktop.value).toBe('large');
  });

  it('come back while the fork is running, without announcing a change', async () => {
    const runtime = startFork();
    await runtime.persistSettings({ fileEditorProgram: 'neovim', buddySize: 'large' }, { surface: 'desktop' });
    await officialSave();
    const changes = await runtime.reconcileExternalSettings({ source: 'preferences', changedKeys: [] });
    expect(changes.flatMap(({ changedKeys }) => changedKeys)).not.toContain('buddySize');
    expect(await runtime.readSettingsFromDisk({ surface: 'desktop' })).toMatchObject({ fileEditorProgram: 'neovim', buddySize: 'large' });
  });

  it('never replace a newer choice', async () => {
    await startFork().persistSettings({ buddySize: 'large' }, { surface: 'desktop' });
    await startFork().persistSettings({ buddySize: 'small' }, { surface: 'desktop' });
    await officialSave();
    expect((await read()).buddySize).toBe('small');
    const fields = await storedFields();
    fields.buddySize = { updatedAt: 0, surfaces: { desktop: { value: 'medium', updatedAt: Date.now() } } };
    await fsPromises.writeFile(preferencesFile(), JSON.stringify({ version: 1, fields }));
    expect((await read()).buddySize).toBe('medium');
  });

  it('stay cleared when the fork cleared them', async () => {
    await startFork().persistSettings({ fileEditorProgram: 'neovim', mainBuddyKind: 'cat' }, { surface: 'desktop' });
    await startFork().persistSettings({ fileEditorProgram: undefined }, { surface: 'desktop' });
    await officialSave();
    const settings = await read();
    expect(settings).not.toHaveProperty('fileEditorProgram');
    expect(settings.mainBuddyKind).toBe('cat');
  });

  it('come back when they were chosen before this copy existed', async () => {
    await startFork().persistSettings({ buddySize: 'large' }, { surface: 'desktop' });
    await fsPromises.rm(path.join(directory, 'preferences.fork.json'));
    await startFork().readSettingsFromDiskMigrated();
    await officialSave();
    expect((await read()).buddySize).toBe('large');
  });

  it('stay readable when the copy is damaged', async () => {
    await startFork().persistSettings({ buddySize: 'large', themeId: 'nord' }, { surface: 'desktop' });
    await fsPromises.writeFile(path.join(directory, 'preferences.fork.json'), '{ not json');
    expect(await read()).toMatchObject({ buddySize: 'large', themeId: 'nord' });
    await startFork().persistSettings({ themeId: 'dracula' }, { surface: 'desktop' });
    await officialSave();
    expect((await read()).buddySize).toBe('large');
  });

  it('start over when the user deletes preferences.json', async () => {
    await startFork().persistSettings({ buddySize: 'large' }, { surface: 'desktop' });
    await fsPromises.rm(preferencesFile());
    await startFork().readSettingsFromDiskMigrated();
    expect(await read()).not.toHaveProperty('buddySize');
  });

  it('keep a choice another fork process made between two official saves', async () => {
    await startFork().persistSettings({ buddySize: 'large' }, { surface: 'desktop' });
    await officialSave();
    const erased = await Promise.all([preferencesFile(), settingsFile()].map(async (file) => [file, await fsPromises.readFile(file)]));
    const running = startFork();
    expect((await running.readSettingsFromDisk({ surface: 'desktop' })).buddySize).toBe('large');
    await startFork().persistSettings({ buddySize: 'small' }, { surface: 'desktop' });
    for (const [file, bytes] of erased) await fsPromises.writeFile(file, bytes);
    expect((await running.readSettingsFromDisk({ surface: 'desktop' })).buddySize).toBe('small');
    await running.persistSettings({ themeId: 'dracula' }, { surface: 'desktop' });
    expect((await storedFields()).buddySize.surfaces.desktop.value).toBe('small');
  });

  it('save while the same process keeps reading the files', async () => {
    const runtime = startFork();
    await runtime.persistSettings({ themeId: 'nord' }, { surface: 'desktop' });
    let saving = true;
    const reads = (async () => { while (saving) await runtime.readSettingsFromDisk({ surface: 'desktop' }); })();
    for (const buddySize of ['large', 'small', 'medium', 'large']) {
      await officialSave();
      await runtime.persistSettings({ buddySize }, { surface: 'desktop' });
      expect((await storedFields()).buddySize.surfaces.desktop.value).toBe(buddySize);
    }
    saving = false;
    await reads;
  });

  it('come back when a crash left preferences.json blank', async () => {
    await startFork().persistSettings({ buddySize: 'large', fileEditorProgram: 'neovim' }, { surface: 'desktop' });
    await fsPromises.writeFile(preferencesFile(), '');
    expect(await startFork().readSettingsFromDiskMigrated({ surface: 'desktop' })).toMatchObject({ buddySize: 'large', fileEditorProgram: 'neovim' });
    expect((await storedFields()).buddySize.surfaces.desktop.value).toBe('large');
  });

  it('leave no temporary copy behind after a crash', async () => {
    await startFork().persistSettings({ buddySize: 'large' }, { surface: 'desktop' });
    const old = Date.now() - 3_600_000;
    const leftover = path.join(directory, `preferences.fork.json.tmp-2147483647-${old}-123e4567-e89b-42d3-a456-426614174111`);
    await fsPromises.writeFile(leftover, '{}');
    await fsPromises.utimes(leftover, old / 1000, old / 1000);
    await startFork().readSettingsFromDiskMigrated();
    await expect(fsPromises.access(leftover)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('stay out of account sync, so a profile from an official build settles at once', async () => {
    const runtime = startFork();
    await runtime.persistSettings({ themeId: 'nord', fileEditorProgram: 'neovim', buddySize: 'large' }, { surface: 'desktop' });
    const { revision } = await runtime.readProfile();
    expect(await runtime.importProfile({ enterToSend: true }, revision)).toMatchObject({ result: 'applied' });
    expect({ ...(await runtime.readProfile()).units }).toEqual({ enterToSend: true });
    const settings = await runtime.readSettingsFromDisk({ surface: 'desktop' });
    expect(settings).toMatchObject({ enterToSend: true, fileEditorProgram: 'neovim', buddySize: 'large' });
    expect(settings).not.toHaveProperty('themeId');
  });
});
