import React from 'react';
import { useChatSessionSelection } from '@/components/chat/chatColumnSession';
import { toast } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { opencodeClient } from '@/lib/opencode/client';
import { useDirectorySync } from '@/sync/sync-context';
import type { State } from '@/sync/types';
import { getActiveAssistantContext, hasBackgroundableWork } from './useAssistantStatus';

function useCanBackgroundWork(): boolean {
    const { sessionId, directory } = useChatSessionSelection();
    return useDirectorySync(
        React.useCallback((state: State) => {
            const { assistantId } = getActiveAssistantContext(state.message[sessionId ?? ''] ?? []);
            return assistantId !== null && hasBackgroundableWork(state.part[assistantId] ?? []);
        }, [sessionId]),
        directory ?? undefined,
    );
}

export function useHeldWork(onHold: (isHeld: boolean) => void): boolean {
    const canBackground = useCanBackgroundWork();
    React.useLayoutEffect(() => {
        if (!canBackground) return;
        onHold(true);
        return () => onHold(false);
    }, [canBackground, onHold]);
    return canBackground;
}

export function useBackgroundSessionWork(): () => void {
    const { t } = useI18n();
    const { sessionId, directory } = useChatSessionSelection();

    return React.useCallback(() => {
        if (!sessionId) return;
        opencodeClient.backgroundSessionWork(sessionId, directory).catch(() => {
            toast.error(t('chat.statusRow.background.failed'));
        });
    }, [directory, sessionId, t]);
}
