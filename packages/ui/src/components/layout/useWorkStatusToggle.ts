import { useWorkStatusEnabled } from '@/components/chat/work-status/useWorkStatusEnabled';
import { useKeybind } from '@/hooks/useKeybind';
import { useI18n } from '@/lib/i18n';
import { formatShortcutForDisplay, getEffectiveShortcutCombo } from '@/lib/shortcuts';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';

export function useWorkStatusToggle(available: boolean) {
  const { t } = useI18n();
  const enabled = useWorkStatusEnabled();
  const fits = useUIStore((state) => state.workStatusPanelFits);
  const overlayOpen = useUIStore((state) => state.workStatusOverlayOpen);
  const overrides = useUIStore((state) => state.shortcutOverrides);
  const active = enabled && (fits || overlayOpen);
  const label = active
    ? t('header.workStatusPanel.hide')
    : t(fits ? 'header.workStatusPanel.show' : 'header.workStatusPanel.showOverlay');
  const shortcut = formatShortcutForDisplay(getEffectiveShortcutCombo('toggle_work_status', overrides), '');

  const setEnabled = (next: boolean) => {
    const ui = useUIStore.getState();
    const draft = useSessionUIStore.getState().newSessionDraft;
    if (draft?.open) ui.setWorkStatusShownDraftId(next ? draft.draftId : null);
    if (next || !draft?.open) ui.setWorkStatusPanelEnabled(next);
  };

  const toggle = () => {
    if (fits) {
      setEnabled(!enabled);
      return;
    }
    if (!enabled) setEnabled(true);
    useUIStore.getState().setWorkStatusOverlayOpen(!active);
  };

  useKeybind('toggle_work_status', () => {
    if (!available || useUIStore.getState().isHomeOpen) return false;
    toggle();
  });

  return { active, label, shortcut, toggle };
}
