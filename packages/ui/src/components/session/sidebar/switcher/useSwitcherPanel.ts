import { CHATS_PLACE, type SwitcherPanel } from '@/lib/sidebarSections';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSwitcherFilter } from '../sections/sectionActions';
import { useProjectSwitcher } from './projectSwitcherState';

export const useSwitcherPanel = (available: boolean, projects: readonly { id: string }[]) => {
  const switcher = useProjectSwitcher(available);
  const switcherOn = switcher !== 'off';
  const chosenPlace = useSessionDisplayStore((state) => state.switcherProjectId);
  const showsChats = useSessionDisplayStore((state) => state.showChatsSection);
  const shownFilter = useSwitcherFilter();
  const chosenFilter = shownFilter === 'tabs' ? null : shownFilter;
  if (!switcherOn) return { switcherOn, namesPlace: false, place: null, onProject: false, filter: null, panel: undefined };
  const exists = chosenPlace === CHATS_PLACE ? showsChats : projects.some((project) => project.id === chosenPlace);
  const place = exists ? chosenPlace : null;
  const panel: SwitcherPanel = chosenFilter === 'pinned' ? 'pinned' : place === CHATS_PLACE ? 'chats' : 'projects';
  return { switcherOn, namesPlace: switcher === 'row', place, onProject: place !== null && place !== CHATS_PLACE, filter: chosenFilter, panel };
};
