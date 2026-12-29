import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import type { GitRemote } from '@/lib/api/types';
import { getRuntimeKey, switchRuntimeEndpoint } from '@/lib/runtime-switch';
import { selectKnownRemotes, useGitRemotesStore } from './useGitRemotesStore';

const remote = (name: string): GitRemote => ({ name, fetchUrl: `https://example.com/${name}.git`, pushUrl: `https://example.com/${name}.git` });
const [origin, upstream] = [remote('origin'), remote('upstream')];
const { fetchRemotes, dropRemovedRemote } = useGitRemotesStore.getState();
const known = (directory: string) => selectKnownRemotes(useGitRemotesStore.getState(), getRuntimeKey(), directory);
const fails = { getRemotes: async () => { throw new Error('Git took too long'); } };
const heldRead = (directory: string) => {
  let answer: (remotes: GitRemote[]) => void = () => {};
  const answered = new Promise<GitRemote[]>((resolve) => { answer = resolve; });
  const settled = fetchRemotes(directory, { getRemotes: () => answered });
  return async (remotes: GitRemote[]) => { answer(remotes); await settled; };
};

let errors: ReturnType<typeof spyOn>;
beforeEach(() => {
  useGitRemotesStore.setState({ repositories: new Map() });
  errors = spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => errors.mockRestore());

test('keeps the remotes of each directory through a failed read, and tells unread, failed and none apart', async () => {
  expect(known('/repo')).toEqual({ list: null, failed: false });
  await fetchRemotes('/repo', fails);
  expect(known('/repo')).toEqual({ list: null, failed: true });

  await fetchRemotes('/repo', { getRemotes: async () => [origin] });
  await fetchRemotes('/none', { getRemotes: async () => [] });
  await fetchRemotes('/repo', fails);
  expect(known('/repo')).toEqual({ list: [origin], failed: true });
  expect(known('/none')).toEqual({ list: [], failed: false });

  const answer = heldRead('/repo');
  expect(known('/repo')).toEqual({ list: [origin], failed: false });
  await answer([origin, upstream]);
  expect(known('/repo').list).toEqual([origin, upstream]);
});

test('an empty list whose newer read failed no longer counts as having no remotes', async () => {
  await fetchRemotes('/repo', { getRemotes: async () => [] });
  await fetchRemotes('/repo', fails);
  const answer = heldRead('/repo');
  expect(known('/repo')).toEqual({ list: null, failed: false });
  await answer([]);
  expect(known('/repo')).toEqual({ list: [], failed: false });
});

test('an older read never replaces a newer one, nor brings back a removed remote', async () => {
  const [older, newer] = [heldRead('/repo'), heldRead('/repo')];
  await newer([origin, upstream]);
  await older([origin]);
  expect(known('/repo').list).toEqual([origin, upstream]);

  const beforeRemoval = heldRead('/repo');
  dropRemovedRemote('/repo', 'upstream');
  expect(known('/repo').list).toEqual([origin]);
  await beforeRemoval([origin, upstream]);
  expect(known('/repo').list).toEqual([origin]);
});

test('an answer that arrives after a server switch stays with the server that was asked', async () => {
  const answer = heldRead('/repo');
  switchRuntimeEndpoint({ apiBaseUrl: 'http://other-server.test', runtimeKey: 'server:other', clientToken: null });
  try {
    await answer([origin]);
    expect(known('/repo')).toEqual({ list: null, failed: false });
  } finally {
    switchRuntimeEndpoint({ apiBaseUrl: '', clientToken: null });
  }
  expect(known('/repo').list).toEqual([origin]);
});
