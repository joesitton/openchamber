import { create } from 'zustand';
import type { GitAPI, GitRemote } from '@/lib/api/types';
import { getRuntimeKey } from '@/lib/runtime-switch';

type KnownRemotes = { list: GitRemote[] | null; failed: boolean };

interface GitRemotesStore {
  repositories: ReadonlyMap<string, KnownRemotes>;
  fetchRemotes: (directory: string, git: Pick<GitAPI, 'getRemotes'>) => Promise<void>;
  dropRemovedRemote: (directory: string, name: string) => void;
}

const UNREAD: KnownRemotes = { list: null, failed: false };
const newestReads = new Map<string, number>();

const repositoryKey = (runtimeKey: string, directory: string) => JSON.stringify([runtimeKey, directory]);

const outdateReads = (key: string): number => {
  const read = (newestReads.get(key) ?? 0) + 1;
  newestReads.set(key, read);
  return read;
};

export const selectKnownRemotes = (state: GitRemotesStore, runtimeKey: string, directory: string | null | undefined): KnownRemotes =>
  (directory ? state.repositories.get(repositoryKey(runtimeKey, directory)) : undefined) ?? UNREAD;

export const useGitRemotesStore = create<GitRemotesStore>()((set, get) => {
  const update = (key: string, change: (known: KnownRemotes) => KnownRemotes) => {
    const known = get().repositories.get(key) ?? UNREAD;
    const next = change(known);
    if (next !== known) set({ repositories: new Map(get().repositories).set(key, next) });
  };
  return {
    repositories: new Map(),

    fetchRemotes: async (directory, git) => {
      const key = repositoryKey(getRuntimeKey(), directory);
      const read = outdateReads(key);
      update(key, (known) => (known.failed ? { list: known.list?.length ? known.list : null, failed: false } : known));
      let answer: KnownRemotes | null = null;
      try {
        answer = { list: await git.getRemotes(directory), failed: false };
      } catch (error) {
        console.error('Failed to fetch git remotes:', error);
      }
      if (newestReads.get(key) !== read) return;
      update(key, (known) => answer ?? { ...known, failed: true });
    },

    dropRemovedRemote: (directory, name) => {
      const key = repositoryKey(getRuntimeKey(), directory);
      outdateReads(key);
      update(key, (known) => ({ ...known, list: known.list?.filter((remote) => remote.name !== name) ?? null }));
    },
  };
});
