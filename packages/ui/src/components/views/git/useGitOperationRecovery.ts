import React from 'react';
import type { GitAPI, SourceControlAPI } from '@/lib/api/types';
import { isGitOperationUnresolved, refreshGitOperation, type GitOperationRead } from '@/lib/boundGitNetworkOperation';
import { getRuntimeKey, subscribeRuntimeEndpointChanged, subscribeRuntimeEndpointWillChange } from '@/lib/runtime-switch';
import { gitOperationRecoveryOwner, type PendingGitReference } from '@/lib/source-control/git-operation-recovery';
import { useIsGitRepo } from '@/stores/useGitStore';
import { useLatestRef } from '@/hooks/useLatestRef';
import { useRepeatWhile, type RepeatOptions } from '@/hooks/useRepeatWhile';

export type GitActionRecovery = {
  reads: GitOperationRead[];
  executing: boolean;
  checking: boolean;
  pending?: PendingGitReference[];
  problem?: 'storage' | 'capacity' | 'reconciling' | 'repository' | null;
};

export type GitBlockedReason = 'running' | 'unknown' | NonNullable<GitActionRecovery['problem']>;

const EMPTY_RECOVERY: GitActionRecovery = { reads: [], executing: false, checking: false };
const FOLLOW_MS = 2_000;

const isInProgress = (read: GitOperationRead): boolean => read.availability === 'available'
  && (read.operation.state === 'planned' || read.operation.state === 'running');
const hasEnded = (read: GitOperationRead): boolean => read.availability === 'available' && !isInProgress(read);

export function useGitOperationRecovery(
  directory: string | null | undefined,
  git: Pick<GitAPI, 'getNetworkOperation' | 'cancelNetworkOperation'>,
  sourceControl: Pick<SourceControlAPI, 'repositoryBinding'>,
  { owner = gitOperationRecoveryOwner, kind = 'repository', scheduleFollow, onTransferEnded }: {
    owner?: typeof gitOperationRecoveryOwner;
    kind?: 'repository' | 'clone';
    scheduleFollow?: RepeatOptions['schedule'];
    onTransferEnded?: () => void;
  } = {},
) {
  const runtime = React.useSyncExternalStore(subscribeRuntimeEndpointChanged, getRuntimeKey, getRuntimeKey);
  const stored = React.useSyncExternalStore(owner.subscribe, owner.getSnapshot, owner.getSnapshot);
  const key = JSON.stringify([runtime, directory, kind]);
  const [scope, setScope] = React.useState<{ key: string; runtimeKey: string; repositoryId: string | null } | null>(null);
  const [scopeFailed, setScopeFailed] = React.useState(false);
  const [entries, setEntries] = React.useState<Map<string, GitActionRecovery>>(() => new Map());
  const currentEntries = React.useRef(entries);
  const currentScope = React.useRef(key);
  const revision = React.useRef(0);
  currentScope.current = key;
  const write = React.useCallback((scope: string, entry: GitActionRecovery) => {
    const next = new Map(currentEntries.current);
    next.set(scope, entry);
    currentEntries.current = next;
    setEntries(next);
  }, []);
  const pending = scope?.key === key ? stored.references.filter((reference) => reference.runtimeKey === scope.runtimeKey && reference.repositoryId === scope.repositoryId) : [];
  const local = entries.get(key);
  const problem = stored.problem ?? (scope?.key !== key ? scopeFailed ? 'repository' : 'reconciling' : null);
  const entry: GitActionRecovery | undefined = local || pending.length || problem
    ? { ...(local ?? EMPTY_RECOVERY), pending, problem } : undefined;
  const unresolved = local?.reads.filter(isGitOperationUnresolved) ?? [];
  const blocked = Boolean(!stored.ready || problem || pending.length || local?.executing || local?.checking || unresolved.length);
  const blockedReason = ((): GitBlockedReason | null => {
    if (!blocked) return null;
    if (problem && problem !== 'reconciling') return problem;
    if (unresolved.some((read) => !isInProgress(read))) return 'unknown';
    if (local?.executing || unresolved.length) return 'running';
    return !stored.ready || problem || local?.checking ? 'reconciling' : 'unknown';
  })();
  const following = !local?.executing && unresolved.some(isInProgress);

  React.useEffect(() => subscribeRuntimeEndpointWillChange(() => {
    revision.current += 1;
    const next = new Map(currentEntries.current);
    let changed = false;
    for (const [scope, entry] of next) {
      if (!entry.reads.some(isGitOperationUnresolved)) continue;
      next.set(scope, { ...entry, reads: entry.reads.map((read) => isGitOperationUnresolved(read) ? { ...read, availability: 'unavailable' } : read) });
      changed = true;
    }
    if (changed) { currentEntries.current = next; setEntries(next); }
  }), []);
  const resolveScope = React.useCallback(async () => {
    owner.hydrate();
    if (!directory) return;
    const capturedRevision = revision.current;
    try {
      const [runtimeKey, repositoryId] = await Promise.all([owner.runtimeKey(runtime), kind === 'clone'
        ? Promise.resolve(null) : sourceControl.repositoryBinding(directory).then((binding) => binding.repository.repositoryId)]);
      if (currentScope.current !== key || getRuntimeKey() !== runtime || revision.current !== capturedRevision) return;
      setScope({ key, runtimeKey, repositoryId });
      setScopeFailed(false);
    } catch {
      if (currentScope.current === key) setScopeFailed(true);
    }
  }, [directory, key, kind, owner, runtime, sourceControl]);
  React.useEffect(() => { void resolveScope(); }, [resolveScope]);
  const isGitRepo = useIsGitRepo(kind === 'clone' ? null : directory ?? null);
  React.useEffect(() => {
    if (scopeFailed && isGitRepo === true) void resolveScope();
  }, [isGitRepo, resolveScope, scopeFailed]);

  const dropAbandoned = React.useCallback(async (read: GitOperationRead, isCurrent: () => boolean): Promise<GitOperationRead | null> => {
    if (read.availability !== 'available' || !owner.isAbandoned(read.operation)) return read;
    const next = await refreshGitOperation(git, read, 'cancel-if-planned', getRuntimeKey, isCurrent);
    if (next.availability !== 'available') return read;
    try { await owner.complete(next, isCurrent); } catch { return read; }
    return next.operation.state === 'cancelled' ? null : next;
  }, [git, owner]);

  const latestOnTransferEnded = useLatestRef(onTransferEnded);
  const reportEnded = React.useCallback((ended: boolean) => {
    if (ended && currentScope.current === key && getRuntimeKey() === runtime) latestOnTransferEnded.current?.();
  }, [key, latestOnTransferEnded, runtime]);

  const reconcile = React.useCallback(async (references: PendingGitReference[]): Promise<boolean> => {
    let ended = false;
    const capturedRevision = revision.current;
    const isCurrent = () => getRuntimeKey() === runtime && revision.current === capturedRevision;
    write(key, { ...(currentEntries.current.get(key) ?? EMPTY_RECOVERY), checking: true });
    for (const reference of references) {
      const found = await owner.reconcile(reference, git, runtime, isCurrent);
      if (!found || !isCurrent()) continue;
      const read = await dropAbandoned(found, isCurrent);
      if (!isCurrent()) continue;
      const latest = currentEntries.current.get(key) ?? EMPTY_RECOVERY;
      const previous = latest.reads.find((previous) => previous.operation.operationId === reference.operationId);
      if (previous?.availability === 'available' && previous.operation.state !== 'planned' && previous.operation.state !== 'running') continue;
      if (read && hasEnded(read)) ended = true;
      const reads = latest.reads.filter((previous) => previous.operation.operationId !== reference.operationId);
      write(key, { ...latest, reads: read ? [...reads, read] : reads });
    }
    const latest = currentEntries.current.get(key);
    if (latest) write(key, { ...latest, checking: false });
    return ended;
  }, [dropAbandoned, git, key, owner, runtime, write]);

  useRepeatWhile({ active: following, key, delayMs: FOLLOW_MS, schedule: scheduleFollow }, async (stillFollowing) => {
    const capturedRevision = revision.current;
    const isCurrent = () => stillFollowing() && getRuntimeKey() === runtime && revision.current === capturedRevision;
    let ended = false;
    for (const read of (currentEntries.current.get(key)?.reads ?? []).filter(isInProgress)) {
      const seen = await refreshGitOperation(git, read, 'refresh', getRuntimeKey, isCurrent);
      if (!isCurrent()) return;
      if (seen.availability !== 'available') continue;
      const next = await dropAbandoned(seen, isCurrent);
      if (!isCurrent()) return;
      if (next && hasEnded(next)) {
        try { await owner.complete(next, isCurrent); } catch { continue; }
        if (!isCurrent()) return;
        ended = true;
      }
      const latest = currentEntries.current.get(key);
      if (!latest) return;
      const kept = next && next.operation.state !== 'succeeded' ? next : null;
      write(key, { ...latest, reads: latest.reads.flatMap((entry) => entry.operation.operationId === read.operation.operationId ? kept ? [kept] : [] : [entry]) });
    }
    reportEnded(ended);
  });

  React.useEffect(() => {
    if (scope?.key !== key || !stored.ready) return;
    const reads = currentEntries.current.get(key)?.reads ?? [];
    const restored = stored.references.filter((reference) => reference.runtimeKey === scope.runtimeKey
      && reference.repositoryId === scope.repositoryId && !reads.some((read) => read.operation.operationId === reference.operationId && read.availability === 'available'));
    if (restored.length) void reconcile(restored).then(reportEnded);
  }, [key, scope, stored.references, stored.ready, reconcile, reportEnded]);

  const start = () => {
    const previous = currentEntries.current.get(key);
    if (blocked || currentScope.current !== key || getRuntimeKey() !== runtime || previous?.executing || previous?.checking || previous?.reads.some(isGitOperationUnresolved)) return null;
    try { owner.assertWritable(); } catch { return null; }
    if (!scope || owner.getSnapshot().references.some((reference) => reference.runtimeKey === scope.runtimeKey && reference.repositoryId === scope.repositoryId)) return null;
    let action: GitActionRecovery = { ...EMPTY_RECOVERY, executing: true };
    const capturedRevision = revision.current;
    write(key, action);
    const update = (change: Partial<GitActionRecovery>) => {
      action = { ...action, ...change };
      write(key, action);
    };
    return {
      isCurrent: () => currentScope.current === key && getRuntimeKey() === runtime && revision.current === capturedRevision,
      sameRuntime: () => getRuntimeKey() === runtime && revision.current === capturedRevision,
      onOperation: (read: GitOperationRead) => {
        if (read.runtimeKey !== runtime) return;
        action = currentEntries.current.get(key) ?? action;
        const reads = [...action.reads];
        const index = reads.findIndex((previous) => previous.operation.operationId === read.operation.operationId);
        if (index < 0) reads.push(read);
        else {
          const previous = reads[index];
          if (previous.availability === 'available' && previous.operation.state !== 'planned' && previous.operation.state !== 'running'
            && previous.operation !== read.operation) return;
          reads[index] = read;
        }
        update({ reads });
      },
      finish: () => {
        const latest = currentEntries.current.get(key);
        if (!latest) return;
        action = latest;
        const reads = action.reads.filter((read) => read.availability !== 'available' || read.operation.state !== 'succeeded');
        update({ executing: false, reads });
      },
    };
  };

  const check = async (action: 'refresh' | 'cancel'): Promise<boolean> => {
    if (currentScope.current !== key || getRuntimeKey() !== runtime) return false;
    if (scope?.key !== key || !stored.ready) {
      await resolveScope();
      if (scope?.key !== key || !owner.getSnapshot().ready) return false;
      if (action === 'refresh') {
        return reconcile(owner.getSnapshot().references.filter((reference) => reference.runtimeKey === scope.runtimeKey && reference.repositoryId === scope.repositoryId));
      }
    }
    const previous = currentEntries.current.get(key);
    if (previous?.checking) return false;
    if (action === 'refresh' && pending.length) return reconcile(pending);
    const read = previous?.reads.at(-1);
    if (!directory || !previous || !read) return false;
    write(key, { ...previous, checking: true });
    const targets = action === 'cancel' ? [read] : previous.reads.filter((entry) => entry === read || isGitOperationUnresolved(entry));
    const nexts = new Map<string, GitOperationRead>();
    const capturedRevision = revision.current;
    const isCurrent = () => currentScope.current === key && getRuntimeKey() === runtime && revision.current === capturedRevision;
    try {
      const repositoryId = kind === 'clone' ? null : (await sourceControl.repositoryBinding(directory)).repository.repositoryId;
      for (const target of targets) {
        if (!isCurrent() || repositoryId !== ('repositoryId' in target.operation.target ? target.operation.target.repositoryId : null)) continue;
        const next = await refreshGitOperation(git, target, action, getRuntimeKey, isCurrent);
        nexts.set(target.operation.operationId, next);
        await owner.complete(next, isCurrent);
      }
    } catch { /* Failed reads and writes retain the durable blocker. */ }
    const latest = currentEntries.current.get(key);
    if (!latest) return false;
    const reads = latest.reads.map((previous): GitOperationRead => {
      const target = targets.find((entry) => entry.operation.operationId === previous.operation.operationId);
      if (!target) return previous;
      if (previous !== target && previous.availability === 'available' && previous.operation.state !== 'planned' && previous.operation.state !== 'running') return previous;
      return nexts.get(target.operation.operationId) ?? { ...target, availability: 'unavailable' };
    });
    write(key, { ...latest, reads, checking: false });
    return targets.some((target) => {
      const next = nexts.get(target.operation.operationId);
      return !hasEnded(target) && next !== undefined && hasEnded(next);
    });
  };

  React.useEffect(() => {
    const online = () => { if (pending.length || currentEntries.current.get(key)?.reads.some(isGitOperationUnresolved)) void check('refresh').then(reportEnded); };
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  });
  const refresh = async (afterwards?: () => Promise<void>) => {
    const capturedRevision = revision.current;
    const ended = await check('refresh');
    if (!afterwards) { reportEnded(ended); return; }
    if (getRuntimeKey() === runtime && revision.current === capturedRevision) await afterwards();
  };
  const cancel = async () => { reportEnded(await check('cancel')); };
  return { entry, blocked, blockedReason, start, refresh, cancel };
}
