import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';

export const useWorkStatusEnabled = (): boolean => {
  const enabled = useUIStore((state) => state.workStatusPanelEnabled);
  const shownDraftId = useUIStore((state) => state.workStatusShownDraftId);
  const draftId = useSessionUIStore((state) => (state.newSessionDraft?.open ? state.newSessionDraft.draftId : null));
  return enabled && (draftId === null || draftId === shownDraftId);
};
