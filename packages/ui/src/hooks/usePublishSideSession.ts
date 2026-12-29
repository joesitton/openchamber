import { useEffect } from 'react';
import { setSideSessionId } from '@/components/layout/rightSlot';

export const usePublishSideSession = (sessionId: string | null): void => {
  useEffect(() => {
    setSideSessionId(sessionId);
    return () => setSideSessionId(null);
  }, [sessionId]);
};
