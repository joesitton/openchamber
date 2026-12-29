import React from 'react';
import { runBackgroundNetworkTask } from '@/lib/background-network';
import { readSessionContextReport, type SessionContextReport } from '@/lib/opencode/session-context-report';
import { getRuntimeKey, subscribeRuntimeEndpointChanged } from '@/lib/runtime-switch';
import { afterDelay } from '@/lib/timing/afterDelay';
import { subscribeServerConnect } from '@/sync/server-connect';

type Entry = {
  loaded: { report: SessionContextReport; version: string; epoch: string } | null;
  reading: string | null;
  failed: string | null;
};

const EMPTY: Entry = { loaded: null, reading: null, failed: null };
const ENTRY_LIMIT = 30;
const SETTLE_MS = 300;

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
};

const store = (owner: string, entry: Entry) => {
  entries.delete(owner);
  entries.set(owner, entry);
  const oldest = entries.keys().next();
  if (entries.size > ENTRY_LIMIT && !oldest.done) entries.delete(oldest.value);
  for (const notify of listeners) notify();
};

const needsRead = (entry: Entry, version: string) => (
  entry.loaded?.version !== version && entry.reading !== version && entry.failed !== version
);

const load = (owner: string, version: string, epoch: string, task: () => Promise<SessionContextReport>) => {
  const before = entries.get(owner) ?? EMPTY;
  if (!needsRead(before, version)) return;
  store(owner, { ...before, reading: version, failed: null });
  const settle = (next: (entry: Entry) => Entry) => {
    const entry = entries.get(owner);
    if (entry?.reading === version) store(owner, { ...next(entry), reading: null });
  };
  void runBackgroundNetworkTask(task).then(
    (report) => settle((entry) => (report ? { ...entry, loaded: { report, version, epoch } } : entry)),
    () => settle((entry) => ({ ...entry, failed: version })),
  );
};

const forgetFailure = (owner: string) => {
  const entry = entries.get(owner);
  if (entry && entry.failed !== null) store(owner, { ...entry, failed: null });
};

type Options = {
  sessionId: string | null;
  directory: string | null;
  version: string | null;
  epoch: string;
  sending: boolean;
  visible: boolean;
  read?: typeof readSessionContextReport;
};

export function useSessionContextReport({ sessionId, directory, version, epoch, sending, visible, read = readSessionContextReport }: Options) {
  const runtime = React.useSyncExternalStore(subscribeRuntimeEndpointChanged, getRuntimeKey, getRuntimeKey);
  const owner = `${runtime}\0${directory}\0${sessionId}`;
  const getEntry = React.useCallback(() => entries.get(owner) ?? EMPTY, [owner]);
  const { loaded, failed, ...entry } = React.useSyncExternalStore(subscribe, getEntry, getEntry);
  const needed = version !== null && needsRead({ loaded, failed, ...entry }, version);

  React.useEffect(() => {
    if (!visible) return;
    const recover = () => forgetFailure(owner);
    recover();
    return subscribeServerConnect(recover);
  }, [owner, visible]);

  React.useEffect(() => {
    if (!needed || sending || !visible || !sessionId || !directory) return;
    const start = () => load(owner, version, epoch, () => read(directory, sessionId));
    if (!entries.has(owner)) {
      start();
      return;
    }
    return afterDelay(SETTLE_MS, start);
  }, [directory, epoch, needed, owner, read, sending, sessionId, version, visible]);

  React.useEffect(() => {
    const current = entries.get(owner);
    if (!current?.loaded || current.loaded.version !== version || current.loaded.epoch === epoch) return;
    store(owner, { ...current, loaded: { ...current.loaded, epoch } });
  }, [epoch, loaded, owner, version]);

  const retry = React.useCallback(() => forgetFailure(owner), [owner]);
  const outdated = version === null || (loaded?.version !== version && loaded?.epoch !== epoch);
  return { report: outdated ? null : loaded?.report ?? null, failed: version !== null && failed === version, retry };
}
