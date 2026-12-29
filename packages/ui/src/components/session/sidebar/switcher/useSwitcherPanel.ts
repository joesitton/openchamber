import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSwitcherView } from '../sections/sectionActions';
import { useProjectSwitcher } from './projectSwitcherState';

const panelOf = (view: ReturnType<typeof useSwitcherView>): 'projects' | 'pinned' | 'chats' => (
  view === 'pinned' || view === 'chats' ? view : 'projects'
);

export const useSwitcherPanel = (available: boolean) => {
  const switcherOn = useProjectSwitcher(available) !== 'off';
  const switcherProjectId = useSessionDisplayStore((state) => state.switcherProjectId);
  const chosenView = useSwitcherView();
  const switcherView = switcherOn ? chosenView : null;
  return { switcherOn, switcherProjectId, switcherView, panel: switcherOn ? panelOf(switcherView) : undefined };
};
