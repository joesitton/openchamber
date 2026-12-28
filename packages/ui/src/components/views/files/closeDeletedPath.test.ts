import { afterEach, beforeEach, expect, test } from 'bun:test';

import { setContextActionForwarder } from '@/lib/contextWindow/routing';
import { keepFileDraft, readFileDraft } from '@/lib/fileDrafts';
import { useUIStore } from '@/stores/useUIStore';
import { closeDeletedPath } from './closeDeletedPath';

const original = useUIStore.getState();
const paths = () => (useUIStore.getState().contextPanelByDirectory['/repo']?.tabs ?? []).map((tab) => tab.targetPath);

beforeEach(() => { useUIStore.setState({ contextPanelByDirectory: {} }); });
afterEach(() => {
  setContextActionForwarder(null);
  useUIStore.setState(original, true);
});

test('deleting from the main window closes the files and drafts the panel window holds', () => {
  const forwarded: Array<() => void> = [];
  setContextActionForwarder((action, args) => {
    // SAFETY: replays a routed call with its own arguments, as the panel window does.
    forwarded.push(() => (useUIStore.getState()[action] as (...values: readonly unknown[]) => void)(...args));
    return true;
  });
  keepFileDraft('/repo/src/a.ts', { draft: 'left in the main window', lineEnding: '\n' });
  closeDeletedPath({ tabs: '/repo', files: '/repo' }, '/repo/src');
  setContextActionForwarder(null);
  expect(readFileDraft('/repo/src/a.ts')).toBeNull();

  // From here on the store is the panel window's, with files the main window never knew of.
  useUIStore.getState().openContextFile('/repo', '/repo/src/a.ts');
  useUIStore.getState().openContextFile('/repo', '/repo/keep.ts');
  keepFileDraft('/repo/src/a.ts', { draft: 'unsaved', lineEnding: '\n' });
  for (const run of forwarded) run();

  expect(paths()).toEqual(['/repo/keep.ts']);
  expect(readFileDraft('/repo/src/a.ts')).toBeNull();
});
