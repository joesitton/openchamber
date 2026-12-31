import React from 'react';
import { subscribeChatDraftWrites } from '@/lib/chatDraftPersistence';

export function useChatDraftWrites(onWrite: Parameters<typeof subscribeChatDraftWrites>[0]): void {
  React.useEffect(() => subscribeChatDraftWrites(onWrite), [onWrite]);
}
