import React from 'react';
import { useI18n } from '@/lib/i18n';
import { machineGlyphs } from '@/lib/locations/machine-icons';
import { useGitStore } from '@/stores/useGitStore';
import { useRuntimeAPIs } from '@/hooks/useRuntimeAPIs';
import { useNestedGitDirectory } from '@/hooks/useNestedGitDirectory';
import { useWorktreeBootstrapPending } from '@/hooks/useWorktreeBootstrapPending';
import { runBackgroundNetworkTask } from '@/lib/background-network';
import { useFreshestSourceControlVisualSummaryForBranch } from '@/stores/useGitHubPrStatusStore';
import { useUIStore } from '@/stores/useUIStore';
import { useSpaceNameOf } from '@/lib/spaces/space-mark';
import { useDraftRemoteTarget } from '@/lib/locations/useDraftRemoteTarget';
import { nodeIdOfLocation } from '@/lib/locations/location';
import { useNodeMark } from '@/lib/locations/nodes-store';
import { panelContentDirectory } from '@/lib/spaces/space-creation-requests';
import { sessionEvents } from '@/lib/sessionEvents';
import { normalizePath } from '@/lib/pathNormalization';
import { useSourceControlProvider } from '@/lib/source-control/providers/registry';
import { useMobileAppActions } from '@/apps/mobileAppContext';
import { useOpenTrackerItem } from '@/components/sourceBoard/openTrackerItem';
import { isVSCodeRuntime } from '@/lib/desktop';
import { openExternalUrl } from '@/lib/url';
import { useLeaveWorkStatus } from './leaveWorkStatus';
import { resolvePrRowTarget } from './prRowTarget';

export const useRepositoryStatus = (sessionId: string | null, directory: string | null) => {
  const { t } = useI18n();
  const mobile = useMobileAppActions();
  const isVSCode = isVSCodeRuntime();
  const leaveWorkStatus = useLeaveWorkStatus();
  const openTrackerItem = useOpenTrackerItem();
  const { git } = useRuntimeAPIs();
  const ensureStatus = useGitStore((state) => state.ensureStatus);
  const fetchStatus = useGitStore((state) => state.fetchStatus);
  const clearDiffCache = useGitStore((state) => state.clearDiffCache);

  const draftSpace = useDraftRemoteTarget();
  const repositoryDirectory = sessionId ? directory : panelContentDirectory(draftSpace, directory);
  const { gitDirectory, rootIsGitRepo, repositoriesKnown } = useNestedGitDirectory(repositoryDirectory);

  const gitStatus = useGitStore(
    React.useCallback(
      (state) => (gitDirectory ? state.directories.get(gitDirectory)?.status ?? null : null),
      [gitDirectory],
    ),
  );

  const worktreeCreationPending = useWorktreeBootstrapPending(gitDirectory);
  const [checkedGitDirectory, setCheckedGitDirectory] = React.useState<string | null>(null);
  const [postBootstrapRefreshDirectory, setPostBootstrapRefreshDirectory] = React.useState<string | null>(null);
  const awaitingPostBootstrapStatus = postBootstrapRefreshDirectory !== null
    && postBootstrapRefreshDirectory === gitDirectory;

  React.useEffect(() => {
    if (!gitDirectory || !git) return;
    if (worktreeCreationPending) {
      setPostBootstrapRefreshDirectory(gitDirectory);
      return;
    }
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };
    const markChecked = () => {
      if (!cancelled) setCheckedGitDirectory(gitDirectory);
    };
    if (awaitingPostBootstrapStatus) {
      void runBackgroundNetworkTask(() => fetchStatus(gitDirectory, git, {
        force: true,
        silent: true,
        throwOnError: true,
      }))
        .then(() => {
          if (!cancelled) {
            setPostBootstrapRefreshDirectory((current) => (current === gitDirectory ? null : current));
          }
        })
        .catch(markChecked);
      return cancel;
    }
    void runBackgroundNetworkTask(() => ensureStatus(gitDirectory, git)).finally(markChecked);
    return cancel;
  }, [gitDirectory, git, ensureStatus, fetchStatus, worktreeCreationPending, awaitingPostBootstrapStatus]);

  React.useEffect(() => {
    if (!gitDirectory || !git) return;
    return sessionEvents.onGitRefreshHint((hint) => {
      if (normalizePath(hint.directory) !== normalizePath(gitDirectory)) return;
      if (hint.paths?.length) {
        clearDiffCache(gitDirectory, hint.paths);
      }
      void fetchStatus(gitDirectory, git, { silent: true });
    });
  }, [clearDiffCache, gitDirectory, fetchStatus, git]);

  const branch = gitStatus?.current?.trim() || null;

  const nestedRepoLabel = React.useMemo(() => {
    if (!repositoryDirectory || !gitDirectory || gitDirectory === repositoryDirectory) return null;
    const rootPrefix = `${repositoryDirectory}/`;
    return gitDirectory.startsWith(rootPrefix) ? gitDirectory.slice(rootPrefix.length) : gitDirectory;
  }, [gitDirectory, repositoryDirectory]);

  const spaceName = useSpaceNameOf(directory);
  const machineMark = useNodeMark(nodeIdOfLocation(directory));
  const machine = machineMark
    ? { name: machineMark.name || t('sessions.sidebar.grouping.machineUnnamed'), icon: machineGlyphs[machineMark.icon ?? 'server'] }
    : null;

  const pr = useFreshestSourceControlVisualSummaryForBranch(gitDirectory, branch);
  const prUrl = pr?.url ?? null;
  const prDescriptor = useSourceControlProvider(pr?.provider);
  const prChecks = pr?.checks && pr.checks.total > 0 ? pr.checks : null;

  const openContextSurface = useUIStore((state) => state.openContextSurface);
  const openContextPanelTab = useUIStore((state) => state.openContextPanelTab);
  const openGit = React.useCallback(() => {
    if (!directory) return;
    if (mobile) mobile.openChanges();
    else openContextSurface(directory, 'git');
  }, [directory, mobile, openContextSurface]);
  const openPr = React.useCallback(() => {
    if (!directory) return;
    if (isVSCode) {
      if (prUrl) void openExternalUrl(prUrl);
      return;
    }
    if (mobile) {
      if (!prUrl) return;
      openTrackerItem(prUrl, directory);
      leaveWorkStatus?.();
      return;
    }
    openContextPanelTab(directory, { mode: 'pr' });
  }, [directory, isVSCode, leaveWorkStatus, mobile, openContextPanelTab, openTrackerItem, prUrl]);
  const openChanges = React.useCallback(() => {
    if (!directory) return;
    if (mobile) mobile.openChanges();
    else openContextPanelTab(directory, { mode: 'diff', diffScope: 'working' });
  }, [directory, mobile, openContextPanelTab]);

  const changed = React.useMemo(() => {
    if (worktreeCreationPending || awaitingPostBootstrapStatus) return null;
    const files = gitStatus?.files ?? [];
    if (files.length === 0) return null;
    const stats = gitStatus?.diffStats;
    let additions = 0;
    let deletions = 0;
    if (stats) {
      for (const entry of [...Object.values(stats.staged ?? {}), ...Object.values(stats.working ?? {})]) {
        additions += entry?.insertions ?? 0;
        deletions += entry?.deletions ?? 0;
      }
    }
    return { files: files.length, additions, deletions };
  }, [gitStatus?.files, gitStatus?.diffStats, worktreeCreationPending, awaitingPostBootstrapStatus]);

  const attentionReason = gitStatus?.attentionReason
    ?? (gitStatus?.rebaseInProgress ? 'rebase' : null)
    ?? (gitStatus?.mergeInProgress ? 'merge' : null);
  const attentionLabel = attentionReason === 'merge' ? t('chat.workStatus.attention.merge')
    : attentionReason === 'rebase' ? t('chat.workStatus.attention.rebase')
      : attentionReason === 'cherry-pick' ? t('chat.workStatus.attention.cherryPick')
        : attentionReason === 'revert' ? t('chat.workStatus.attention.revert')
          : attentionReason === 'bisect' ? t('chat.workStatus.attention.bisect')
            : null;

  const rootIsPlainFolder = rootIsGitRepo === false && gitDirectory === repositoryDirectory;
  const pending = Boolean(gitDirectory) && (
    worktreeCreationPending
    || (rootIsPlainFolder ? !repositoriesKnown : !gitStatus && checkedGitDirectory !== gitDirectory)
  );
  const opensPanels = Boolean(directory) && !isVSCode;

  return {
    pending,
    hasContent: Boolean(spaceName || machine || branch || changed || pr || attentionLabel),
    attentionLabel,
    spaceName,
    machine,
    branch,
    ahead: gitStatus?.ahead ?? 0,
    behind: gitStatus?.behind ?? 0,
    nestedRepoLabel,
    changed,
    pr,
    prChecks,
    prDescriptor,
    openGit: opensPanels ? openGit : undefined,
    openChanges: opensPanels ? openChanges : undefined,
    openPr: resolvePrRowTarget({ directory, prUrl, mobile: Boolean(mobile), vscode: isVSCode }) ? openPr : undefined,
  };
};
