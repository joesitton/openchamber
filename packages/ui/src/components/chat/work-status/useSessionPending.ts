import { useSessionMessageLoadState } from '@/sync/directory-sync-hooks';
import { useSessionMessagesResolved } from '@/sync/session-message-hooks';
import { useSessionRecordReading } from '@/sync/session-record-reads';

export const useSessionMessagesPending = (sessionId: string | null, directory: string | null): boolean => {
  const resolved = useSessionMessagesResolved(sessionId ?? '', directory ?? undefined);
  const failed = useSessionMessageLoadState(sessionId ?? '', directory ?? undefined).status === 'error';
  return sessionId !== null && !resolved && !failed;
};

export const useSessionRecordPending = (sessionId: string | null, directory: string | null, held: boolean): boolean => {
  const messagesPending = useSessionMessagesPending(sessionId, directory);
  const reading = useSessionRecordReading(sessionId);
  return !held && (messagesPending || reading);
};
