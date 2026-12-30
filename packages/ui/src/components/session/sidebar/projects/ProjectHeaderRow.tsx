import React from 'react';
import { formatPathForDisplay } from '@/lib/utils';
import { machinePathOf } from '@/lib/locations/location';
import { CollapsedSessionActivityIndicator } from '../sessions/collapsedActivityIndicator';
import type { SessionNode } from '../types';
import type { ProjectMenuActions } from './ProjectMenuItems';
import type { SessionProjectScrollerActions, SessionProjectScrollerView } from './SessionProjectScroller';
import { getProjectLabel } from './sessionProjectListActions';
import type { ProjectSection } from './sessionProjectRender';
import { SortableProjectItem } from './sortableItems';

export type ProjectHeaderActions = ProjectMenuActions & { onNewSession: () => void };

type Props = {
  section: ProjectSection;
  collapsed: boolean;
  collapsedNodes?: readonly SessionNode[];
  sortGroup: string;
  disabled: boolean;
  isRepo: boolean;
  /** Set while the list shows one project: the header then picks a project instead of folding. */
  pickerOptions?: React.ComponentProps<typeof SortableProjectItem>['projectPickerOptions'];
  view: SessionProjectScrollerView;
  actions: SessionProjectScrollerActions;
  headerActionsOf: (section: ProjectSection, collapsed: boolean) => ProjectHeaderActions;
  openSidebarMenuKey: string | null;
  setOpenSidebarMenuKey: (key: string | null) => void;
};

const NO_NODES: readonly SessionNode[] = [];

const sameHeader = (previous: Props, next: Props): boolean => (
  // SAFETY: the keys are read from a Props value.
  (Object.keys({ ...previous, ...next }) as Array<keyof Props>).every((key) => {
    if (key !== 'collapsedNodes') return Object.is(previous[key], next[key]);
    // Every row model lists a folded project's nodes anew.
    const before = previous.collapsedNodes ?? NO_NODES;
    const after = next.collapsedNodes ?? NO_NODES;
    return before.length === after.length && before.every((node, index) => node === after[index]);
  })
);

/** Memoized: a header carries its menus, so folding one project must not redraw the others. */
export const ProjectHeaderRow = React.memo(function ProjectHeaderRow({
  section, collapsed, collapsedNodes = NO_NODES, sortGroup, disabled, isRepo, pickerOptions, view, actions, headerActionsOf, openSidebarMenuKey, setOpenSidebarMenuKey,
}: Props) {
  const { project, groups } = section;
  return <SortableProjectItem
    id={project.id}
    sortGroup={sortGroup}
    switcherOn={view.switcherOn}
    disabled={disabled}
    projectLabel={getProjectLabel(project, view.homeDirectory)}
    projectDescription={formatPathForDisplay(machinePathOf(project.normalizedPath), view.homeDirectory)}
    projectDirectory={project.normalizedPath}
    projectIcon={project.icon} projectColor={project.color} projectIconImage={project.iconImage} projectIconBackground={project.iconBackground}
    isCollapsed={collapsed} isRepo={isRepo}
    hideDirectoryControls={view.hideDirectoryControls}
    mobileVariant={view.mobileVariant} alwaysShowActions={view.alwaysShowActions}
    statusIndicator={collapsed
      ? (actions.renderProjectStatusIndicator?.(project.id, groups)
        ?? (collapsedNodes.length > 0 ? <CollapsedSessionActivityIndicator nodes={collapsedNodes} /> : null))
      : null}
    openSidebarMenuKey={openSidebarMenuKey} setOpenSidebarMenuKey={setOpenSidebarMenuKey}
    projectPickerOptions={pickerOptions}
    onProjectSelect={pickerOptions ? actions.setSingleProjectId : undefined}
    onToggle={() => { if (!pickerOptions) actions.toggleProject(project.id); }}
    {...headerActionsOf(section, collapsed)}
    showCreateButtons
  />;
}, sameHeader);
