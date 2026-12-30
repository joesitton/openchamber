import React from 'react';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/sync/sync-context';
import { useWorkStatusGoalObjective } from './goalObjective';
import { useReportWorkStatusPresence } from './presenceContext';
import { WORK_STATUS_SECTION_LABEL_KEYS } from './sections';
import { WorkStatusTouchContext } from './touchContext';
import { useSessionRecordPending } from './useSessionPending';
import { WorkStatusGoalRow } from './WorkStatusGoalRow';
import { WorkStatusSection } from './WorkStatusPrimitives';

export const WorkStatusGoalSection: React.FC<{ sessionId: string | null; directory: string | null }> = ({ sessionId, directory }) => {
  const { t } = useI18n();
  const touch = React.useContext(WorkStatusTouchContext);
  const hasGoal = useWorkStatusGoalObjective(sessionId, directory) !== null;
  const session = useSession(sessionId ?? '', directory ?? undefined);
  const recordPending = useSessionRecordPending(sessionId, directory, session !== undefined);
  useReportWorkStatusPresence('session', hasGoal, recordPending);

  if (!hasGoal) return null;
  return (
    <WorkStatusSection title={t(WORK_STATUS_SECTION_LABEL_KEYS.session)} headless={!touch}>
      <WorkStatusGoalRow sessionId={sessionId} directory={directory} />
    </WorkStatusSection>
  );
};
