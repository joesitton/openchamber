import React from 'react';

import { StatusMark } from '@/components/session/StatusMark';
import { useI18n } from '@/lib/i18n';
import { useIsSessionAiRenamePending } from '@/sync/use-session-ai-rename';

export const HeaderRenameMark: React.FC<{ sessionId: string; directory: string }> = ({ sessionId, directory }) => {
  const { t } = useI18n();
  return useIsSessionAiRenamePending(sessionId, directory)
    ? <StatusMark name="status-job" className="me-1 text-muted-foreground" aria-label={t('sessions.aiRename.generating')} />
    : null;
};
