import React from 'react';

import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { markShownRepliesSeen, showReplies } from '@/sync/session-unread';
import { isSessionOnScreen } from '@/sync/viewed-sessions';

export const useShownReplies = (sessionId: string, lastAnsweredAt: number, visit: number): void => {
    const listed = useGlobalSessionsStore((state) => state.entityById.has(sessionId));
    React.useEffect(() => {
        if (lastAnsweredAt === 0) return;
        const hide = showReplies(sessionId, lastAnsweredAt);
        if (listed && isSessionOnScreen(sessionId)) markShownRepliesSeen(sessionId);
        return hide;
    }, [lastAnsweredAt, listed, sessionId, visit]);
};
