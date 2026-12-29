import React from 'react';
import { holdOrder, rankByLatestActivity } from '@/components/session/sidebar/list/projectSort';
import type { ProjectSection } from '@/components/session/sidebar/projects/sessionProjectRender';
import type { SessionOwnershipIndex } from '@/components/session/sidebar/sessions/sessionOwnership';
import type { ProjectSortOrder } from '@/stores/useSessionDisplayStore';

const projectIdOf = (section: ProjectSection): string => section.project.id;

export const useHeldProjectOrder = (
  sections: readonly ProjectSection[],
  sortOrder: ProjectSortOrder,
  sessionsByProject: SessionOwnershipIndex['sessionsByProject'],
) => {
  const [heldOrder, setHeldOrder] = React.useState<readonly string[] | null>(null);
  const shownOrderRef = React.useRef<readonly string[]>([]);
  const holdsOrder = sortOrder === 'recent';
  React.useEffect(() => {
    if (!holdsOrder) setHeldOrder(null);
  }, [holdsOrder]);
  const orderedSections = React.useMemo(() => {
    const ranked = rankByLatestActivity(sections, sortOrder, projectIdOf, sessionsByProject);
    return [...(heldOrder && holdsOrder ? holdOrder(ranked, heldOrder, projectIdOf) : ranked)];
  }, [heldOrder, holdsOrder, sections, sessionsByProject, sortOrder]);
  React.useEffect(() => {
    shownOrderRef.current = orderedSections.map(projectIdOf);
  }, [orderedSections]);
  const holdProjectOrder = React.useCallback(() => setHeldOrder(shownOrderRef.current), []);
  const releaseProjectOrder = React.useCallback(() => setHeldOrder(null), []);
  return { orderedSections, holdsOrder, holdProjectOrder, releaseProjectOrder };
};
