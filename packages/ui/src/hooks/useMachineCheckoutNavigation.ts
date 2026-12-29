import React from 'react';
import { create } from 'zustand';
import { captureRuntimeInstance } from '@/lib/runtime-switch';
import { isSplitByComputer, resolveSidebarGrouping, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useUIStore } from '@/stores/useUIStore';
import { showSessionList } from '@/lib/workspace/showSessionList';
import { clearSidebarFocus } from '@/components/session/sidebar/sections/sectionActions';
import { sidebarComputerKey } from '@/components/session/sidebar/sessionSidebarBlocks';
import { nodeIdOfLocation } from '@/lib/locations/location';
import { createProjectIdFromPath, projectPathFromId } from '@/lib/projectId';
import { useProjectSwitcherStore } from '@/components/session/sidebar/switcher/projectSwitcherState';
import { PROJECTS_CAPTION_COLLAPSE_KEY, QUIET_PROJECTS_KEY, sidebarSectionActivityKey, type SessionSidebarRowModel } from '@/components/session/sidebar/sessionSidebarRowModel';
import type { ProjectSection } from '@/components/session/sidebar/projects/sessionProjectRender';
import type { useSessionProjectViewState } from '@/components/session/sidebar/projects/useSessionProjectViewState';

type CheckoutReveal = {
  projectId: string;
  isCurrentRuntime: () => boolean;
};

const useMachineCheckoutReveal = create<{ request: CheckoutReveal | null }>(() => ({ request: null }));

export const revealMachineCheckout = (project: { id: string }, checkout: string): void => {
  const display = useSessionDisplayStore.getState();
  if (resolveSidebarGrouping(display) === 'time') display.setSidebarGrouping('project');
  const projectId = isSplitByComputer(useSessionDisplayStore.getState()) ? createProjectIdFromPath(checkout) : project.id;
  if (display.projectDisplayMode === 'single') display.setSingleProjectId(projectId);
  display.setSwitcherProjectId(null);
  clearSidebarFocus();
  showSessionList();
  useUIStore.getState().setSettingsDialogOpen(false);
  useMachineCheckoutReveal.setState({ request: { projectId, isCurrentRuntime: captureRuntimeInstance() } });
};

export const useOnMachineCheckoutReveal = (onReveal: () => void): void => {
  const handle = React.useRef(onReveal);
  handle.current = onReveal;
  React.useEffect(() => useMachineCheckoutReveal.subscribe(({ request }) => {
    if (request?.isCurrentRuntime()) handle.current();
  }), []);
};

type ProjectView = ReturnType<typeof useSessionProjectViewState>;

export const useRevealMachineCheckoutInTree = (
  sections: readonly ProjectSection[],
  projectGroups: ReadonlyMap<string, readonly string[]>,
  { collapsedActivities, collapsedProjects }: ProjectView['state'],
  { toggleProject, setCollapsedActivities }: Pick<ProjectView['actions'], 'toggleProject' | 'setCollapsedActivities'>,
): void => {
  const request = useMachineCheckoutReveal((state) => state.request);
  const quiet = useProjectSwitcherStore((state) => request !== null && state.status.quietProjectIds.has(request.projectId));
  React.useLayoutEffect(() => {
    if (!request?.isCurrentRuntime() || !sections.some(({ project }) => project.id === request.projectId)) return;
    if (quiet && !collapsedActivities.has(QUIET_PROJECTS_KEY)) {
      setCollapsedActivities((previous) => new Set([...previous, QUIET_PROJECTS_KEY]));
    }
    const { projectId } = request;
    const projectGroup = [...projectGroups].find(([, ids]) => ids.includes(projectId));
    const activityKey = projectGroup ? sidebarSectionActivityKey(projectGroup[0]) : PROJECTS_CAPTION_COLLAPSE_KEY;
    const keys = new Set([activityKey, sidebarComputerKey(nodeIdOfLocation(projectPathFromId(projectId)))]);
    if ([...keys].some((key) => collapsedActivities.has(key))) {
      setCollapsedActivities((previous) => new Set([...previous].filter((key) => !keys.has(key))));
    }
    if (collapsedProjects.has(projectId)) toggleProject(projectId);
  }, [quiet, request, sections, projectGroups, collapsedActivities, collapsedProjects, setCollapsedActivities, toggleProject]);
};

export const useScrollToMachineCheckout = (
  model: SessionSidebarRowModel,
  scrollElement: HTMLElement | null,
  virtualizer: { scrollToIndex: (index: number, options: { align: 'start' }) => void },
): void => {
  const request = useMachineCheckoutReveal((state) => state.request);
  const index = request ? model.rowIndexByKey.get(`project:${request.projectId}:header`) : undefined;
  const row = index === undefined ? undefined : model.rows[index];
  React.useEffect(() => {
    if (!request || !scrollElement || scrollElement.clientHeight === 0) return;
    if (request.isCurrentRuntime()) {
      if (index === undefined || row?.kind !== 'project-header' || row.collapsed) return;
      virtualizer.scrollToIndex(index, { align: 'start' });
    }
    useMachineCheckoutReveal.setState({ request: null });
  }, [request, index, row, scrollElement, virtualizer]);
};
