import React from 'react';
import { toast } from '@/components/ui';
import { openSessionInOwner } from '@/lib/contextWindow/panel';
import { useI18n } from '@/lib/i18n';
import { requestMessageFocus } from '@/lib/router/messageFocus';

export const useGoToMessage = (sessionId: string): ((messageId: string) => void) => {
  const { t } = useI18n();
  return React.useCallback((messageId) => {
    const opening = openSessionInOwner(sessionId, { messageId });
    if (opening) void opening.catch(() => toast.error(t('chat.sharedPage.panel.openChatFailed')));
    else requestMessageFocus(sessionId, messageId, true);
  }, [sessionId, t]);
};
