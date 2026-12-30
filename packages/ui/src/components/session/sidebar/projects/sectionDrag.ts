import type { SidebarSectionEntry } from '@/lib/sidebarSections';
import { isPinListSection } from '../sections/sectionMembership';
import type { SessionSidebarRow } from '../sessionSidebarRowModel';

const SECTION_SORT_GROUP = 'sections';
const PIN_SECTION_SORT_GROUP = 'pin-sections';

export const sectionSortGroup = (entry: SidebarSectionEntry, pinsLead: boolean): string => {
  const listsPins = entry.kind === 'custom' ? isPinListSection(entry) : entry.id === 'pinned';
  return pinsLead && listsPins ? PIN_SECTION_SORT_GROUP : SECTION_SORT_GROUP;
};

export const sectionDragId = (sectionId: string): string => `section-drag:${sectionId}`;

export const sectionIdOfRow = (row: SessionSidebarRow): string | null => {
  const key = row.kind === 'activity-header' ? row.activityKey : row.kind === 'caption' ? row.caption : null;
  if (key === null) return null;
  if (key === 'timeline') return 'projects';
  return key.startsWith('section:') ? key.slice('section:'.length) : key;
};
