import { sidebarSectionReadsActivity, type SidebarSectionEntry } from '@/lib/sidebarSections';
import { resolveProjectSwitcher, useSessionDisplayStore, type ProjectSortOrder } from '@/stores/useSessionDisplayStore';
import { useSidebarSectionsUiStore } from '../sections/sectionActions';

const filtersByActivity = (section: SidebarSectionEntry): boolean => section.kind === 'custom'
  && section.grouping === 'time' && sidebarSectionReadsActivity(section.filter);

export const useSidebarReadsActivityTime = (searchActive: boolean, projectSortOrder: ProjectSortOrder): boolean => {
  const sectionsFilterByActivity = useSessionDisplayStore((state) => state.sections.some(filtersByActivity));
  const draftFiltersByActivity = useSidebarSectionsUiStore((state) => (state.draft ? filtersByActivity(state.draft) : false));
  const foldsQuietProjects = useSessionDisplayStore((state) => resolveProjectSwitcher(state) !== 'off');
  return searchActive || foldsQuietProjects || projectSortOrder === 'recent' || sectionsFilterByActivity || draftFiltersByActivity;
};
