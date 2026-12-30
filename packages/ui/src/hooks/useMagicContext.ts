import React from 'react';
import { readMagicContext, readOriginalMessages, type MagicContext, type OriginalMessage } from '@/lib/magicContext';
import type { SessionContextReport } from '@/lib/opencode/session-context-report';
import { captureRuntimeInstance, getRuntimeKey, subscribeRuntimeEndpointChanged } from '@/lib/runtime-switch';

type Held = { owner: string; context: MagicContext; failed: boolean };

const RECENT_LIMIT = 30;
const recent = new Map<string, MagicContext>();

const remember = (owner: string, context: MagicContext) => {
  recent.delete(owner);
  recent.set(owner, context);
  const oldest = recent.keys().next();
  if (recent.size > RECENT_LIMIT && !oldest.done) recent.delete(oldest.value);
};

const recall = (owner: string, failed: boolean): Held => ({ owner, context: recent.get(owner) ?? null, failed });

export const useMagicContext = (sessionId: string | null, directory: string | null | undefined, report: SessionContextReport | null): Held => {
  const runtime = React.useSyncExternalStore(subscribeRuntimeEndpointChanged, getRuntimeKey, getRuntimeKey);
  const owner = `${runtime}\0${directory}\0${sessionId}`;
  const [held, setHeld] = React.useState(() => recall(owner, false));

  React.useEffect(() => {
    if (!sessionId || !directory || !report) return;
    const controller = new AbortController();
    const isCurrentRuntime = captureRuntimeInstance();
    const isWanted = () => !controller.signal.aborted && isCurrentRuntime();
    readMagicContext(sessionId, directory, controller.signal).then(
      (context) => {
        if (!isWanted()) return;
        remember(owner, context);
        setHeld({ owner, context, failed: false });
      },
      (error) => {
        if (!isWanted()) return;
        console.warn('[magic-context] failed to read:', error);
        setHeld(recall(owner, true));
      },
    );
    return () => controller.abort();
  }, [directory, owner, report, sessionId]);

  return held.owner === owner ? held : recall(owner, false);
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
