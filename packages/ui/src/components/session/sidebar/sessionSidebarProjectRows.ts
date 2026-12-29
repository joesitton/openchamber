import type { Session } from '@/lib/opencode/model';
import { buildGroupRenderDescriptors, type ProjectSection } from './projects/sessionProjectRender';
import { indexNodes, type IndexedSessionNodes } from './sessionNodeIndex';
import { resolveGroupSecondaryMetaOptions } from './sessionRowSecondaryMeta';
import { splitSessionWorktrees } from './sessionRowWorktrees';
import type { SessionSidebarBlock, SessionSidebarProjectGroup } from './sessionSidebarBlocks';
import type { WorktreeInFolder } from './sessionSidebarEntries';
import {
  PROJECTS_CAPTION_COLLAPSE_KEY, QUIET_PROJECTS_KEY, SECTION_HEADER_ESTIMATE, SESSION_ESTIMATE, sidebarSectionActivityKey, STATUS_ESTIMATE,
  type SessionSidebarRow, type SessionSidebarRowModelArgs, type SessionSidebarStickyHeader,
} from './sessionSidebarRowModel';
import { collectGroupActivityNodes } from './sessions/collapsedActivityState';
import { getGroupFolderOwnerKey } from './sessions/sessionFolderIdentity';
import type { SessionGroup, SessionNode } from './types';
import { isGroupWork } from './works/sidebarWorks';

type ProjectsCaption = { key: 'projects' | `section:${string}`; label?: string; preview?: boolean; always: boolean };

type LiveSessionOptions = ReturnType<typeof resolveGroupSecondaryMetaOptions> & {
  nodes: readonly SessionNode[];
  containerKey: string;
  projectId: string;
  groupDirectory: string | null;
  selectionScopeKey: string | null;
  archived: false;
  renderContext: 'project';
  indexedNodes: IndexedSessionNodes;
  selectionPoolOffset: number;
  detailedRoots: boolean;
};

type ProjectRowsContext = {
  args: SessionSidebarRowModelArgs;
  listsProjects: boolean;
  rows: readonly SessionSidebarRow[];
  stickyHeaders: SessionSidebarStickyHeader[];
  selectionDescendantIds: string[];
  sessionById: Map<string, Session>;
  movedSessionIds: ReadonlySet<string>;
  movedGroupKeys: ReadonlySet<string>;
  push: (row: SessionSidebarRow) => void;
  appendSessions: (options: LiveSessionOptions) => void;
  appendGroup: (
    group: SessionGroup, groupKey: string, projectId: string, hideHeader: boolean, limits: undefined, placement: undefined,
    worktreesByMemberId?: ReadonlyMap<string, WorktreeInFolder>, listedWorktrees?: readonly WorktreeInFolder[], sessionWorktrees?: readonly WorktreeInFolder[],
  ) => void;
  collectFiledWorktrees: (descriptors: ReturnType<typeof buildGroupRenderDescriptors>) => Map<string, WorktreeInFolder>;
};

export const createProjectRows = ({
  args, listsProjects, rows, stickyHeaders, selectionDescendantIds, sessionById, movedSessionIds, movedGroupKeys, push, appendSessions, appendGroup, collectFiledWorktrees,
}: ProjectRowsContext) => {
  const appendLiveSessions = (section: ProjectSection, liveRootIds: ReadonlySet<string>): void => {
    const projectId = section.project.id;
    for (const group of section.groups) {
      const groupKey = `${projectId}:${group.id}`;
      if (group.isArchivedBucket || movedGroupKeys.has(groupKey)) continue;
      const nodes = group.sessions.filter((node) => liveRootIds.has(node.session.id) && !movedSessionIds.has(node.session.id));
      if (nodes.length === 0) continue;
      const indexed = indexNodes(nodes);
      const selectionPoolOffset = selectionDescendantIds.length;
      selectionDescendantIds.push(...indexed.preorderIds);
      const detailedWorks = args.detailedZoneRows === true;
      appendSessions({
        nodes, containerKey: groupKey, projectId, groupDirectory: group.directory, selectionScopeKey: getGroupFolderOwnerKey(projectId, group),
        archived: false, renderContext: 'project', indexedNodes: indexed, selectionPoolOffset, detailedRoots: detailedWorks,
        ...resolveGroupSecondaryMetaOptions({ group, detailedWorks, sessionById, sessionOwnerById: args.sessionOwnerById, machineNodes: args.machineNodes }),
      });
    }
  };

  const appendProjectsCaption = (projectSections: readonly ProjectSection[], caption: ProjectsCaption): boolean => {
    const captionHidden = !caption.always && (!args.projectsCaption || args.singleProjectMode || args.showOnlyMainWorkspace || (rows.length === 0 && !args.projectsCaptionAtTop && projectSections.length > 0));
    if (caption.always && projectSections.length === 0) {
      push({ kind: 'caption', key: `caption:${caption.key}`, estimateSize: SECTION_HEADER_ESTIMATE, caption: caption.key, collapsed: false, label: caption.label, preview: caption.preview });
      push({ kind: 'empty', key: `caption:${caption.key}:empty`, estimateSize: STATUS_ESTIMATE, emptyKind: 'section' });
      return true;
    }
    if (captionHidden || !listsProjects) return false;
    const collapsed = args.collapsedActivities.has(caption.key === 'projects' ? PROJECTS_CAPTION_COLLAPSE_KEY : caption.key);
    push({ kind: 'caption', key: `caption:${caption.key}`, estimateSize: SECTION_HEADER_ESTIMATE, caption: caption.key, collapsed, label: caption.label, preview: caption.preview, collapsedNodes: collapsed ? projectSections.flatMap((section) => collectGroupActivityNodes(section.groups, { projectId: section.project.id, movedSessionIds, movedGroupKeys })) : undefined });
    return collapsed;
  };

  const appendProjectSection = (section: ProjectSection): void => {
    const projectId = section.project.id;
    const descriptors = buildGroupRenderDescriptors(section, { mainWorkspaceOnly: args.showOnlyMainWorkspace });
    const projectCollapsed = !args.singleProjectMode && !args.showOnlyMainWorkspace && args.collapsedProjects.has(projectId);
    if (!args.showOnlyMainWorkspace) {
      const rowIndex = rows.length;
      push({ kind: 'project-header', key: `project:${projectId}:header`, estimateSize: SECTION_HEADER_ESTIMATE, section, collapsed: projectCollapsed, collapsedNodes: projectCollapsed && !args.liveRootIds ? collectGroupActivityNodes(section.groups, { projectId, movedSessionIds, movedGroupKeys }) : undefined });
      stickyHeaders.push(Object.freeze({ rowIndex, kind: 'project', id: projectId }));
    }
    if (projectCollapsed) {
      if (args.liveRootIds) appendLiveSessions(section, args.liveRootIds);
      return;
    }
    if (args.singleProjectMode) {
      for (const page of args.projectPages ?? []) {
        push({ kind: 'page', key: `page:${projectId}:${page.id}`, estimateSize: SESSION_ESTIMATE, pageId: page.id, open: page.open, projectId });
      }
    }
    const worktreesByMemberId = collectFiledWorktrees(descriptors);
    const filedGroupKeys = new Set([...worktreesByMemberId.values()].map((entry) => entry.groupKey));
    const hasRootGroup = descriptors.some((descriptor) => descriptor.group.isMain);
    const listedWorktrees = hasRootGroup ? descriptors
      .filter((descriptor) => isGroupWork(descriptor.group)
        && !movedGroupKeys.has(descriptor.groupKey) && !filedGroupKeys.has(descriptor.groupKey))
      .map((descriptor): WorktreeInFolder => ({ group: descriptor.group, groupKey: descriptor.groupKey })) : [];
    const listedGroupKeys = new Set(listedWorktrees.map((entry) => entry.groupKey));
    const worktreeLists = splitSessionWorktrees(listedWorktrees, args.sessionRows);
    for (const { group, groupKey, projectId: ownerId, hideGroupLabel } of descriptors) {
      if (movedGroupKeys.has(groupKey) || filedGroupKeys.has(groupKey) || listedGroupKeys.has(groupKey)) continue;
      if (group.isMain) appendGroup(group, groupKey, ownerId, hideGroupLabel, undefined, undefined, worktreesByMemberId, worktreeLists.grouped, worktreeLists.ungrouped);
      else appendGroup(group, groupKey, ownerId, hideGroupLabel, undefined, undefined);
    }
  };

  const appendProjectSections = (projectSections: readonly ProjectSection[], caption: ProjectsCaption): void => {
    if (appendProjectsCaption(projectSections, caption)) return;
    for (const section of projectSections) appendProjectSection(section);
  };

  const appendQuietProjects = (block: Extract<SessionSidebarBlock, { kind: 'quiet-projects' }>): void => {
    if (args.singleProjectMode || args.showOnlyMainWorkspace) return;
    const quiet = args.sections.filter((section) => block.projectIds.has(section.project.id));
    if (quiet.length === 0) return;
    const collapsed = !args.collapsedActivities.has(QUIET_PROJECTS_KEY);
    push({ kind: 'caption', key: `caption:${QUIET_PROJECTS_KEY}`, estimateSize: SECTION_HEADER_ESTIMATE, caption: QUIET_PROJECTS_KEY, collapsed, label: block.name });
    if (!collapsed) for (const section of quiet) appendProjectSection(section);
  };

  const appendProjectGroup = (block: SessionSidebarProjectGroup): void => {
    if (args.singleProjectMode || args.showOnlyMainWorkspace) return;
    const byId = new Map(args.sections.map((section) => [section.project.id, section]));
    const projectSections = block.projectIds.flatMap((id) => byId.get(id) ?? []);
    if (projectSections.length === 0 && block.hideWhenEmpty && !block.preview) return;
    appendProjectSections(projectSections, { key: sidebarSectionActivityKey(block.id), label: block.name, preview: block.preview, always: true });
  };

  return { appendProjectSections, appendQuietProjects, appendProjectGroup };
};
