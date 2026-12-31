import React from 'react';
import { DiffCount } from '@/components/ui/diff-count';
import { useI18n } from '@/lib/i18n';
import { changeRequestCopy } from '@/lib/source-control/changeRequestCopy';
import { formatChangeRequestReference } from '@/lib/source-control/providers/terminology';
import { useSessionProjectLabel } from '@/components/session/useSessionProjectLabel';
import {
  WorkStatusCallout,
  WorkStatusPill,
  WorkStatusRow,
  WorkStatusSection,
  WorkStatusValue,
} from './WorkStatusPrimitives';
import { useReportWorkStatusPresence } from './presenceContext';
import { PrChecksValue } from './PrChecksValue';
import { prChecksTooltip } from './prChecks';
import { WORK_STATUS_SECTION_LABEL_KEYS } from './sections';
import { useRepositoryStatus } from './useRepositoryStatus';

export const WorkStatusRepositorySection: React.FC<{ sessionId: string | null; directory: string | null }> = ({ sessionId, directory }) => {
  const { t } = useI18n();
  const projectLabel = useSessionProjectLabel(sessionId, directory);
  const {
    pending, hasContent, attentionLabel, spaceName, machine, branch, ahead, behind, nestedRepoLabel,
    changed, pr, prChecks, prDescriptor, openGit, openChanges, openPr,
  } = useRepositoryStatus(sessionId, directory);
  const prTerm = prDescriptor.terminology.changeRequest;
  useReportWorkStatusPresence('repository', hasContent, pending);

  if (!hasContent) return null;
  return (
    <WorkStatusSection title={t(WORK_STATUS_SECTION_LABEL_KEYS.repository)} subject={projectLabel}>
      {attentionLabel ? <WorkStatusCallout>{attentionLabel}</WorkStatusCallout> : null}

      {spaceName ? <WorkStatusRow icon="instance" label={spaceName} labelDir="auto" tooltip={t('sessions.sidebar.group.space')} /> : null}
      {machine ? <WorkStatusRow icon={machine.icon} label={machine.name} labelDir="auto" tooltip={t('sessions.sidebar.group.machine')} /> : null}

      {branch ? (
        <WorkStatusRow
          icon="git-branch"
          onClick={openGit}
          ariaLabel={t('chat.workStatus.action.openGit')}
          label={branch}
          labelDir="ltr"
          value={ahead > 0 || behind > 0 ? (
            <>
              {ahead > 0 ? <WorkStatusValue tone="muted">{`↑${ahead}`}</WorkStatusValue> : null}
              {behind > 0 ? <WorkStatusValue tone="muted">{`↓${behind}`}</WorkStatusValue> : null}
            </>
          ) : undefined}
        />
      ) : null}

      {nestedRepoLabel ? (
        <WorkStatusRow
          icon="folder"
          onClick={openGit}
          ariaLabel={t('chat.workStatus.action.openGit')}
          label={nestedRepoLabel}
          labelDir="ltr"
          muted
        />
      ) : null}

      {changed ? (
        <WorkStatusRow
          icon="file-edit"
          onClick={openChanges}
          ariaLabel={t('chat.workStatus.action.openChanges')}
          label={changed.files === 1
            ? t('chat.workStatus.git.changedFileSingle', { count: changed.files })
            : t('chat.workStatus.git.changedFilePlural', { count: changed.files })}
          value={changed.additions > 0 || changed.deletions > 0
            ? <DiffCount added={changed.additions} removed={changed.deletions} />
            : undefined}
        />
      ) : null}

      {pr ? (
        <WorkStatusRow
          icon="git-pull-request"
          onClick={openPr}
          ariaLabel={t(changeRequestCopy('chat.workStatus.action.openPr', prTerm))}
          iconColor={`var(--pr-${pr.visualState})`}
          label={pr.title ?? t(changeRequestCopy('chat.workStatus.pr.untitled', prTerm))}
          labelDir={pr.title ? 'auto' : undefined}
          value={(
            <WorkStatusPill
              color={`var(--pr-${pr.visualState})`}
              background={`color-mix(in srgb, var(--pr-${pr.visualState}) 18%, transparent)`}
            >
              {pr.draft ? t('chat.workStatus.pr.draft') : formatChangeRequestReference(prDescriptor, pr.number)}
            </WorkStatusPill>
          )}
        />
      ) : null}
      {prChecks ? (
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
    </WorkStatusSection>
  );
};
