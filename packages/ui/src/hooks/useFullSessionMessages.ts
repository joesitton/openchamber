import React from 'react';
import { opencodeClient } from '@/lib/opencode/client';
import type { Message, Part } from '@/lib/opencode/model';
import { afterDelay } from '@/lib/timing/afterDelay';

export type FullSessionMessage = { info: Message; parts: Part[] };
type FullSessionMessages =
  | { status: 'loading'; showProgress: boolean }
  | { status: 'failed'; retry: () => void }
  | { status: 'ready'; messages: ReadonlyMap<string, FullSessionMessage> };

const PROGRESS_DELAY_MS = 500;

export const useFullSessionMessages = (sessionID: string, messageIDs: readonly string[], directory: string): FullSessionMessages => {
  const [attempt, setAttempt] = React.useState(0);
  const [slow, setSlow] = React.useState(false);
  const [result, setResult] = React.useState<ReadonlyMap<string, FullSessionMessage> | 'failed' | null>(null);
  const joinedIDs = [...new Set(messageIDs)].join();

  React.useEffect(() => {
    let active = true;
    const cancelProgress = afterDelay(PROGRESS_DELAY_MS, () => setSlow(true));
    Promise.all(joinedIDs.split(',').map(async (id) => [id, await opencodeClient.getToolContentMessage(sessionID, id, directory)] as const))
      .then(
        (messages) => { if (active) setResult(new Map(messages)); },
        () => { if (active) setResult('failed'); },
      )
      .finally(cancelProgress);
    return () => {
      active = false;
      cancelProgress();
    };
  }, [attempt, directory, joinedIDs, sessionID]);

  const retry = React.useCallback(() => {
    setResult(null);
    setSlow(false);
    setAttempt((value) => value + 1);
  }, []);
  if (result === 'failed') return { status: 'failed', retry };
  if (!result || !messageIDs.some((id) => result.has(id))) return { status: 'loading', showProgress: slow };
  return { status: 'ready', messages: result };
};
