import React from 'react';
import { readMagicContext, readOriginalMessages, type MagicContext, type OriginalMessage } from '@/lib/magicContext';
import type { SessionContextReport } from '@/lib/opencode/session-context-report';
import { captureRuntimeInstance } from '@/lib/runtime-switch';

type Held = { context: MagicContext; failed: boolean };
const NOTHING: Held = { context: null, failed: false };

export const useMagicContext = (sessionId: string, directory: string | undefined, report: SessionContextReport | null): Held => {
  const [held, setHeld] = React.useState(NOTHING);

  React.useEffect(() => {
    if (!directory || !report) return;
    const controller = new AbortController();
    const isCurrentRuntime = captureRuntimeInstance();
    const isWanted = () => !controller.signal.aborted && isCurrentRuntime();
    readMagicContext(sessionId, directory, controller.signal).then(
      (context) => { if (isWanted()) setHeld({ context, failed: false }); },
      (error) => {
        if (!isWanted()) return;
        console.warn('[magic-context] failed to read:', error);
        setHeld(({ context }) => ({ context, failed: true }));
      },
    );
    return () => controller.abort();
  }, [directory, report, sessionId]);

  return held;
};

const STEP = 100;
type Originals = { status: 'loading' | 'failed' | 'ready'; messages: OriginalMessage[]; next: number };

export const useOriginalMessages = (sessionId: string, directory: string, start: number, end: number) => {
  const [held, setHeld] = React.useState<Originals>({ status: 'loading', messages: [], next: start });
  const { status, messages, next } = held;

  React.useEffect(() => {
    if (status !== 'loading') return;
    const controller = new AbortController();
    const last = Math.min(end, next + STEP - 1);
    readOriginalMessages(sessionId, directory, next, last, controller.signal).then(
      (loaded) => {
        if (!controller.signal.aborted) setHeld((before) => ({ status: 'ready', messages: [...before.messages, ...loaded], next: last + 1 }));
      },
      () => { if (!controller.signal.aborted) setHeld((before) => ({ ...before, status: 'failed' })); },
    );
    return () => controller.abort();
  }, [directory, end, next, sessionId, status]);

  const load = React.useCallback(() => setHeld((before) => ({ ...before, status: 'loading' })), []);
  return { status, messages, hasMore: next <= end, load };
};
