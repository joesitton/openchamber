import React from 'react';
import type { GitAPI, GitRemote } from '@/lib/api/types';
import { selectKnownRemotes, useGitRemotesStore } from '@/stores/useGitRemotesStore';
import { useGitStore, useIsGitRepo } from '@/stores/useGitStore';

export type RemotesRead = 'loading' | 'ready' | 'failed';

const NO_REMOTES: GitRemote[] = [];

export function useRepositoryRemotes(directory: string | null | undefined, git: Pick<GitAPI, 'getRemotes'>, active: boolean) {
  const isGitRepo = useIsGitRepo(directory || null);
  const runtimeKey = useGitStore((state) => state.runtimeKey);
  const { list, failed } = useGitRemotesStore((state) => selectKnownRemotes(state, runtimeKey, directory));
  const fetchRemotes = useGitRemotesStore((state) => state.fetchRemotes);
  const refreshRemotes = React.useCallback(async () => {
    if (directory && isGitRepo === true) await fetchRemotes(directory, git);
  }, [directory, fetchRemotes, git, isGitRepo]);
  React.useEffect(() => {
    if (active) void refreshRemotes();
  }, [active, refreshRemotes, runtimeKey]);
  const remotesRead: RemotesRead = failed ? 'failed' : list ? 'ready' : 'loading';
  return { remotes: list ?? NO_REMOTES, remotesRead, refreshRemotes };
}
