import { getRuntimeKey, captureRuntimeInstance, subscribeRuntimeEndpointWillChange } from '@/lib/runtime-switch';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore, type SessionUIState } from '@/sync/session-ui-store';

type DraftOptions = NonNullable<Parameters<SessionUIState['openNewSessionDraft']>[0]>;
type Origin = { sessionId: string; directory: string | null; isSameRuntime: () => boolean };
type Sent = { sessionId: string; wasPending: boolean; isCreated: boolean; next: DraftOptions };

let draftId: number | null = null;
let isArranging = false;
let unsent: { runtimeKey: string; options: DraftOptions } | null = null;

const arrange = (change: () => void) => {
  isArranging = true;
  try {
    change();
  } finally {
    isArranging = false;
  }
};

const optionsOf = ({ target, selectedProjectId, directoryOverride, lead }: SessionUIState['newSessionDraft']): DraftOptions => (
  target === 'chat' ? { target, lead } : { selectedProjectId: selectedProjectId ?? undefined, directoryOverride: directoryOverride ?? undefined, lead }
);

const openDraft = (options: DraftOptions) => {
  arrange(() => useSessionUIStore.getState().openNewSessionDraft({ ...options, automatic: true }));
  draftId = useSessionUIStore.getState().newSessionDraft.draftId;
};

export const isHomeDraftChange = ({ newSessionDraft, currentSessionId, materializedDraftSessionId }: SessionUIState): boolean => (
  draftId !== null && (isArranging || (newSessionDraft.draftId === draftId && (newSessionDraft.open || materializedDraftSessionId === currentSessionId)))
);

export function holdHomeDraft(onSent?: (sessionId: string) => void): () => void {
  const { newSessionDraft, currentSessionId, currentSessionDirectory } = useSessionUIStore.getState();
  const origin: Origin | null = currentSessionId ? { sessionId: currentSessionId, directory: currentSessionDirectory, isSameRuntime: captureRuntimeInstance() } : null;
  let sent: Sent | null = null;
  let isHeld = true;
  draftId = newSessionDraft.draftId;
  if (!newSessionDraft.open) openDraft(unsent?.runtimeKey === getRuntimeKey() ? unsent.options : {});

  const stopFollowing = useSessionUIStore.subscribe((state, previous) => {
    if (isArranging) return;
    const made = state.materializedDraftSessionId;
    if (made && made !== previous.materializedDraftSessionId) onSent?.(made);
    if (state.newSessionDraft.open) {
      sent = null;
      return;
    }
    const id = state.currentSessionId;
    if (id && id !== previous.currentSessionId) {
      sent = state.materializedDraftSessionId === id && state.newSessionDraft.draftId === draftId
        ? { sessionId: id, wasPending: false, isCreated: false, next: sent?.next ?? {} } : null;
    }
    if (previous.newSessionDraft.open && previous.newSessionDraft.draftId === draftId) {
      sent = { sessionId: '', wasPending: false, isCreated: false, next: optionsOf(previous.newSessionDraft) };
    }
    if (!sent || sent.sessionId !== id) return;
    const pending = state.pendingDraftSends.get(id);
    if (pending) {
      sent.wasPending = true;
      sent.isCreated = pending.sessionCreated;
    } else if (sent.wasPending && sent.isCreated) {
      const { next } = sent;
      sent = null;
      openDraft(next);
    }
  });

  const release = () => {
    if (!isHeld) return;
    isHeld = false;
    stopFollowing();
    stopWatchingHome();
    stopWatchingRuntime();
    const { newSessionDraft: draft, setCurrentSession } = useSessionUIStore.getState();
    if (draft.open && draft.draftId === draftId) {
      unsent = { runtimeKey: getRuntimeKey(), options: { ...optionsOf(draft), workDraftId: draft.workDraftId ?? undefined } };
      if (origin?.isSameRuntime() && useGlobalSessionsStore.getState().entityById.has(origin.sessionId)) {
        arrange(() => { void setCurrentSession(origin.sessionId, origin.directory); });
      }
    }
    draftId = null;
  };
  const stopWatchingHome = useUIStore.subscribe(({ isHomeOpen }) => { if (!isHomeOpen) release(); });
  const stopWatchingRuntime = subscribeRuntimeEndpointWillChange(() => useUIStore.getState().setHomeOpen(false));
  return release;
}
