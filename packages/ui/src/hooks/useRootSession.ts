import React from 'react';

import type { Session } from '@/lib/opencode/model';
import { resolveGlobalSessionDirectory, useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { findLiveSession } from '@/sync/live-aggregate';
import { useSyncRuntime } from '@/sync/sync-context';

const MAX_DEPTH = 32;

const findRootSessionId = (sessionId: string, readSession: (id: string) => Pick<Session, 'parentID'> | undefined): string => {
  let rootId = sessionId;
  for (let depth = 0; depth < MAX_DEPTH; depth += 1) {
    const parentId = readSession(rootId)?.parentID;
    if (!parentId) return rootId;
    rootId = parentId;
  }
  return rootId;
};

type RootSession = { id: string | null; directory: string | null };

export const useRootSession = (sessionId: string | null, directory: string | null): RootSession => {
  const { childStores } = useSyncRuntime();
  const readSession = React.useCallback((id: string) => (
    findLiveSession(Array.from(childStores.children.values(), (store) => store.getState()), id)
    ?? useGlobalSessionsStore.getState().entityById.get(id)
  ), [childStores]);
  const subscribe = React.useCallback((notify: () => void) => {
    const stops = [childStores.subscribeAllSelected((state) => state.session, notify), useGlobalSessionsStore.subscribe(notify)];
    return () => stops.forEach((stop) => stop());
  }, [childStores]);
  const readRootId = React.useCallback(() => (sessionId ? findRootSessionId(sessionId, readSession) : null), [readSession, sessionId]);
  const id = React.useSyncExternalStore(subscribe, readRootId, readRootId);
  const readRootDirectory = React.useCallback(() => {
    if (!id || id === sessionId) return directory;
    const root = readSession(id);
    return root ? resolveGlobalSessionDirectory(root) ?? directory : directory;
  }, [directory, id, readSession, sessionId]);
  const rootDirectory = React.useSyncExternalStore(subscribe, readRootDirectory, readRootDirectory);
  return React.useMemo(() => ({ id, directory: rootDirectory }), [id, rootDirectory]);
};
