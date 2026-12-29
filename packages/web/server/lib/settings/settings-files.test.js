import { describe, expect, test } from 'bun:test';
import { buildPreferencesFields, flattenPreferences, legacySettingsDocumentOf } from './settings-files.js';

describe('retired profile settings', () => {
  // A setting removed from the registry can still sit in preferences.json
  // with a per-surface value.
  const fields = {
    themeId: { value: 'nord', updatedAt: 1 },
    retiredSurfaceFlag: { updatedAt: 0, surfaces: { desktop: { value: true, updatedAt: 2 } } },
  };

  test('stay out of the settings a surface reads', () => {
    expect(flattenPreferences(fields, 'desktop')).toEqual({ themeId: 'nord' });
  });

  test('are not written into the shared settings file by an unrelated save', () => {
    const document = { ...flattenPreferences(fields, 'desktop'), themeId: 'dracula' };
    const next = buildPreferencesFields(fields, document, 3, { surface: 'desktop', changedKeys: ['themeId'] });
    expect(legacySettingsDocumentOf(document, next).retiredSurfaceFlag).toBeUndefined();
  });

  test('leave preferences.json only when they are on the retired list, since another build may own the rest', () => {
    const stored = { ...fields, streamingSmoothFollowEnabled: { updatedAt: 0, surfaces: { desktop: { value: true, updatedAt: 2 } } } };
    const next = buildPreferencesFields(stored, { themeId: 'dracula' }, 3, { surface: 'desktop', changedKeys: ['themeId'] });
    expect(next.streamingSmoothFollowEnabled).toBeUndefined();
    expect(next.retiredSurfaceFlag).toEqual(fields.retiredSurfaceFlag);
  });
});
