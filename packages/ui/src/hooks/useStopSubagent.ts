import React from 'react';

import { toast } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { opencodeClient } from '@/lib/opencode/client';

type Subagent = { sessionID: string; directory: string | null | undefined; childSessionID: string | undefined; description: string | undefined };

export const useStopSubagent = ({ sessionID, directory, childSessionID, description }: Subagent) => {
  const { t } = useI18n();
  const [stopping, setStopping] = React.useState(false);
  const stop = React.useCallback(() => {
    if (!childSessionID) return;
    setStopping(true);
    opencodeClient.stopSubagent({ sessionID, directory, childSessionID, description }).catch(() => {
      setStopping(false);
      toast.error(t('chat.toolPart.subagent.stopFailed'));
    });
  }, [childSessionID, description, directory, sessionID, t]);
  return { stopping, stop };
};
