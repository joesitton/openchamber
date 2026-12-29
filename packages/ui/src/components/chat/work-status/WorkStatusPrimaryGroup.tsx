import { machineGlyphs } from '@/lib/locations/machine-icons';
import React from 'react';
import { useI18n } from '@/lib/i18n';
import { useGitStore } from '@/stores/useGitStore';
import { useRuntimeAPIs } from '@/hooks/useRuntimeAPIs';
import { useNestedGitDirectory } from '@/hooks/useNestedGitDirectory';
import { useWorktreeBootstrapPending } from '@/hooks/useWorktreeBootstrapPending';
import { runBackgroundNetworkTask } from '@/lib/background-network';
import { useFreshestSourceControlVisualSummaryForBranch } from '@/stores/useGitHubPrStatusStore';
import { useUIStore } from '@/stores/useUIStore';
import { useSpaceNameOf } from '@/lib/spaces/space-mark';
import { useSessionProjectLabel } from '@/components/session/useSessionProjectLabel';
import { useDraftRemoteTarget } from '@/lib/locations/useDraftRemoteTarget';
import { nodeIdOfLocation } from '@/lib/locations/location';
import { useNodeMark } from '@/lib/locations/nodes-store';
import { panelContentDirectory } from '@/lib/spaces/space-creation-requests';
import { sessionEvents } from '@/lib/sessionEvents';
import { normalizePath } from '@/lib/pathNormalization';
import {
  WorkStatusCallout,
  WorkStatusPill,
  WorkStatusRow,
  WorkStatusSection,
  WorkStatusValue,
} from './WorkStatusPrimitives';
import { useReportWorkStatusPresence } from './presenceContext';
import { WorkStatusTouchContext } from './touchContext';
import { changeRequestCopy } from '@/lib/source-control/changeRequestCopy';
import { formatChangeRequestReference } from '@/lib/source-control/providers/terminology';
import { useSourceControlProvider } from '@/lib/source-control/providers/registry';
import { PrChecksValue } from './PrChecksValue';
import { useMobileAppActions } from '@/apps/mobileAppContext';
import { useOpenTrackerItem } from '@/components/sourceBoard/openTrackerItem';
import { useLeaveWorkStatus } from './leaveWorkStatus';
import { prChecksTooltip } from './prChecks';
import { resolvePrRowTarget } from './prRowTarget';
import { isVSCodeRuntime } from '@/lib/desktop';
import { openExternalUrl } from '@/lib/url';
import { DiffCount } from '@/components/ui/diff-count';
import { useSession } from '@/sync/sync-context';
import { useWorkStatusGoalObjective } from './goalObjective';
import { useSessionRecordPending } from './useSessionPending';
import { WORK_STATUS_SECTION_LABEL_KEYS } from './sections';

type Props = {
  sessionId: string | null;
  directory: string | null;
  goalRow: React.ReactNode;
  showSession: boolean;
  showRepository: boolean;
  mergedAt: 'session' | 'repository' | null;
  children: (sections: { session: React.ReactNode; repository: React.ReactNode }) => React.ReactNode;
};

export const WorkStatusPrimaryGroup: React.FC<Props> = ({ sessionId, directory, goalRow, showSession, showRepository, mergedAt, children }) => {
  const { t } = useI18n();
  const touch = React.useContext(WorkStatusTouchContext);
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
  const { gitDirectory, rootIsGitRepo, repositoriesKnown } = useNestedGitDirectory(repositoryDirectory, { enabled: showRepository });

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
    if (!showRepository || !gitDirectory || !git) return;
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
  }, [gitDirectory, git, ensureStatus, fetchStatus, showRepository, worktreeCreationPending, awaitingPostBootstrapStatus]);

  React.useEffect(() => {
    if (!showRepository || !gitDirectory || !git) return;
    return sessionEvents.onGitRefreshHint((hint) => {
      if (normalizePath(hint.directory) !== normalizePath(gitDirectory)) return;
      if (hint.paths?.length) {
        clearDiffCache(gitDirectory, hint.paths);
      }
      void fetchStatus(gitDirectory, git, { silent: true });
    });
  }, [clearDiffCache, gitDirectory, fetchStatus, git, showRepository]);

  const branch = gitStatus?.current?.trim() || null;

  const nestedRepoLabel = React.useMemo(() => {
    if (!repositoryDirectory || !gitDirectory || gitDirectory === repositoryDirectory) return null;
    const rootPrefix = `${repositoryDirectory}/`;
    return gitDirectory.startsWith(rootPrefix) ? gitDirectory.slice(rootPrefix.length) : gitDirectory;
  }, [gitDirectory, repositoryDirectory]);

  const spaceName = useSpaceNameOf(directory);
  const machineMark = useNodeMark(nodeIdOfLocation(directory));
  const machineName = machineMark ? machineMark.name || t('sessions.sidebar.grouping.machineUnnamed') : null;
  const projectLabel = useSessionProjectLabel(sessionId, directory);

  const prSummary = useFreshestSourceControlVisualSummaryForBranch(gitDirectory, branch);
  const prUrl = prSummary?.url ?? null;
  const prDescriptor = useSourceControlProvider(prSummary?.provider);
  const prTerm = prDescriptor.terminology.changeRequest;

  const openContextSurface = useUIStore((state) => state.openContextSurface);
  const openContextPanelTab = useUIStore((state) => state.openContextPanelTab);
  const openSurface = React.useCallback(
    (mode: 'git' | 'pr') => {
      if (!directory) return;
      if (isVSCode) {
        if (mode === 'pr' && prUrl) void openExternalUrl(prUrl);
        return;
      }
      if (mobile) {
        if (mode === 'git') mobile.openChanges();
        else if (prUrl) {
          openTrackerItem(prUrl, directory);
          leaveWorkStatus?.();
        }
        return;
      }
      if (mode === 'pr') openContextPanelTab(directory, { mode: 'pr' });
      else openContextSurface(directory, mode);
    },
    [directory, isVSCode, leaveWorkStatus, mobile, openContextPanelTab, openContextSurface, openTrackerItem, prUrl],
  );
  const openPr = resolvePrRowTarget({ directory, prUrl, mobile: Boolean(mobile), vscode: isVSCode })
    ? () => openSurface('pr')
    : undefined;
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
    return { files: files.length, additions, deletions, hasStats: Boolean(stats) };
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

  const hasGoal = useWorkStatusGoalObjective(sessionId, directory) !== null;
  const hasSession = showSession && hasGoal;
  const hasRepository = showRepository && Boolean(spaceName || machineName || branch || changed || prSummary || attentionLabel);

  const session = useSession(sessionId ?? '', directory ?? undefined);
  const recordPending = useSessionRecordPending(sessionId, directory, session !== undefined);
  const rootIsPlainFolder = rootIsGitRepo === false && gitDirectory === repositoryDirectory;
  const repositoryPending = showRepository && Boolean(gitDirectory) && (
    worktreeCreationPending
    || (rootIsPlainFolder ? !repositoriesKnown : !gitStatus && checkedGitDirectory !== gitDirectory)
  );

  useReportWorkStatusPresence(
    'session-repository',
    hasSession || hasRepository,
    repositoryPending || (showSession && recordPending),
  );

  const prChecks = prSummary?.checks && prSummary.checks.total > 0 ? prSummary.checks : null;
  const repositoryRows = (
    <>
      {attentionLabel ? <WorkStatusCallout>{attentionLabel}</WorkStatusCallout> : null}

      {!touch && projectLabel ? <WorkStatusRow icon="folder" label={projectLabel} labelDir="auto" /> : null}
      {spaceName ? <WorkStatusRow icon="instance" label={spaceName} labelDir="auto" tooltip={t('sessions.sidebar.group.space')} /> : null}
      {machineName ? <WorkStatusRow icon={machineGlyphs[machineMark?.icon ?? 'server']} label={machineName} labelDir="auto" tooltip={t('sessions.sidebar.group.machine')} /> : null}

      {branch ? (
        <WorkStatusRow
          icon="git-branch"
          onClick={directory && !isVSCode ? () => openSurface('git') : undefined}
          ariaLabel={t('chat.workStatus.action.openGit')}
          label={branch}
          labelDir="ltr"
          value={(gitStatus?.ahead ?? 0) > 0 || (gitStatus?.behind ?? 0) > 0 ? (
            <>
              {(gitStatus?.ahead ?? 0) > 0
                ? <WorkStatusValue tone="muted">{`↑${gitStatus?.ahead}`}</WorkStatusValue> : null}
              {(gitStatus?.behind ?? 0) > 0
                ? <WorkStatusValue tone="muted">{`↓${gitStatus?.behind}`}</WorkStatusValue> : null}
            </>
          ) : undefined}
        />
      ) : null}

      {nestedRepoLabel ? (
        <WorkStatusRow
          icon="folder"
          onClick={directory && !isVSCode ? () => openSurface('git') : undefined}
          ariaLabel={t('chat.workStatus.action.openGit')}
          label={nestedRepoLabel}
          labelDir="ltr"
          muted
        />
      ) : null}

      {changed ? (
        <WorkStatusRow
          icon="file-edit"
          onClick={directory && !isVSCode ? openChanges : undefined}
          ariaLabel={t('chat.workStatus.action.openChanges')}
          label={changed.files === 1
            ? t('chat.workStatus.git.changedFileSingle', { count: changed.files })
            : t('chat.workStatus.git.changedFilePlural', { count: changed.files })}
          value={changed.hasStats && (changed.additions > 0 || changed.deletions > 0) ? (
            <DiffCount added={changed.additions} removed={changed.deletions} />
          ) : undefined}
        />
      ) : null}

      {prSummary ? (
        <>
          <WorkStatusRow
            icon="git-pull-request"
            onClick={openPr}
            ariaLabel={t(changeRequestCopy('chat.workStatus.action.openPr', prTerm))}
            iconColor={`var(--pr-${prSummary.visualState})`}
            label={prSummary.title ?? t(changeRequestCopy('chat.workStatus.pr.untitled', prTerm))}
            labelDir={prSummary.title ? 'auto' : undefined}
            tooltip={!touch && prChecks ? prChecksTooltip(prChecks, t) : undefined}
            value={(
              <>
                {!touch && prChecks ? <PrChecksValue checks={prChecks} /> : null}
                <WorkStatusPill
                  color={`var(--pr-${prSummary.visualState})`}
                  background={`color-mix(in srgb, var(--pr-${prSummary.visualState}) 18%, transparent)`}
                >
                  {prSummary.draft ? t('chat.workStatus.pr.draft') : formatChangeRequestReference(prDescriptor, prSummary.number)}
                </WorkStatusPill>
              </>
            )}
          />
          {touch && prChecks ? (
            <WorkStatusRow
              icon="checkbox-circle"
              onClick={openPr}
              ariaLabel={t(changeRequestCopy('chat.workStatus.action.openPr', prTerm))}
              label={t('chat.workStatus.pr.checks')}
              muted
              tooltip={prChecksTooltip(prChecks, t)}
              value={<PrChecksValue checks={prChecks} />}
            />
          ) : null}
        </>
      ) : null}
    </>
  );

  const sessionTitle = t(WORK_STATUS_SECTION_LABEL_KEYS.session);
  const projectTitle = t('chat.workStatus.section.project');
  if (!touch && mergedAt && hasSession && hasRepository) {
    const combined = (
      <WorkStatusSection title={`${projectTitle} · ${sessionTitle}`} headless>
        {repositoryRows}
        <div aria-hidden className="h-1.5 shrink-0" />
        {goalRow}
      </WorkStatusSection>
    );
    return children(mergedAt === 'session' ? { session: combined, repository: null } : { session: null, repository: combined });
  }
  return children({
    session: hasSession ? (
      <WorkStatusSection title={sessionTitle} headless={!touch}>
        {goalRow}
      </WorkStatusSection>
    ) : null,
    repository: hasRepository ? (
      <WorkStatusSection title={projectTitle} subject={touch ? projectLabel : undefined} headless={!touch}>
        {repositoryRows}
      </WorkStatusSection>
    ) : null,
  });
};
