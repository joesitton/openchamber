import React from 'react';
import { useSessionPlace } from '@/components/overview/useSessionPlace';
import { isChatDirectoryPath } from '@/lib/chatDirectories';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';

export function useSessionPlaceLabel(): (session: Session) => string {
  const { t } = useI18n();
  const { projectOf } = useSessionPlace();
  return React.useCallback((session) => (
    isChatDirectoryPath(session.directory) ? t('sessions.sidebar.activity.chatsTitle') : projectOf(session).label
  ), [projectOf, t]);
}
