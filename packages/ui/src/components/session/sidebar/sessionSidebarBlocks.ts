import { nodeIdOfLocation } from '@/lib/locations/location';
import { ATTENTION_FOCUS_SECTION_ID } from '@/lib/sidebarSections';
import type { SessionGroup, SessionNode } from './types';
import { collectGroupActivityNodes, collectWorkEntryActivityNodes } from './sessions/collapsedActivityState';
import type { SessionSidebarRow, SessionSidebarRowModelArgs, SessionSidebarWorkEntry } from './sessionSidebarRowModel';

export type SessionSidebarBlock =
  | SessionSidebarComputer
  | { kind: 'pages'; pages: readonly { id: string; open: boolean }[] }
  | { kind: 'chats'; machine?: { id: string; nodeId: string; name: string; group: SessionGroup } }
  | { kind: 'pinned'; machine?: { id: string; nodeId: string; name: string; entries: readonly SessionSidebarWorkEntry[] } }
  | { kind: 'work' }
  | { kind: 'custom'; id: string; name: string; entries: readonly SessionSidebarWorkEntry[]; hideWhenEmpty: boolean; preview: boolean; pending?: 'loading' | 'failed' }
  | SessionSidebarProjectGroup
  | { kind: 'projects'; excludedProjectIds?: ReadonlySet<string> }
  | { kind: 'quiet-projects'; name: string; projectIds: ReadonlySet<string> };

export type SessionSidebarProjectGroup = { kind: 'project-group'; id: string; name: string; projectIds: readonly string[]; hideWhenEmpty: boolean; preview: boolean };

type SessionSidebarComputer = { kind: 'computer'; nodeId: string | null; name: string };

/** Lists projects by last use inside every group, with the quiet ones under a caption of their own at the end. */
export const arrangeProjectsByUse = (
  blocks: readonly SessionSidebarBlock[],
  orderedProjectIds: readonly string[],
  quiet: { name: string; projectIds: ReadonlySet<string> },
): readonly SessionSidebarBlock[] => {
  if (!blocks.some((block) => block.kind === 'projects')) return blocks;
  const arranged = blocks.map((block): SessionSidebarBlock => {
    if (block.kind === 'project-group') {
      const members = new Set(block.projectIds);
      const projectIds = orderedProjectIds.filter((id) => members.has(id) && !quiet.projectIds.has(id));
      return { ...block, projectIds, hideWhenEmpty: block.hideWhenEmpty || members.size > 0 };
    }
    return block.kind === 'projects'
      ? { ...block, excludedProjectIds: new Set([...(block.excludedProjectIds ?? []), ...quiet.projectIds]) }
      : block;
  });
  const machines = arranged.findIndex((block) => block.kind === 'computer' && block.nodeId !== null);
  const own = machines < 0 ? arranged : arranged.slice(0, machines);
  const afterProjects = own.reduce((after, block, index) => (block.kind === 'project-group' || block.kind === 'projects' ? index + 1 : after), 0);
  arranged.splice(afterProjects, 0, { kind: 'quiet-projects', ...quiet });
  return arranged;
};

/** Needs you, Running or Waiting on me: a list of sessions that keep their places elsewhere. */
export const isFocusBlock = (block: SessionSidebarBlock): boolean => block.kind === 'custom' && block.id === ATTENTION_FOCUS_SECTION_ID;

/**
 * Chats and pins belong to no project, so with the switcher on they list above the project panel.
 * Those of another computer stay under its heading in the panel. A focus takes the whole panel.
 */
export const splitSharedBlocks = (blocks: readonly SessionSidebarBlock[]): { shared: readonly SessionSidebarBlock[]; panel: readonly SessionSidebarBlock[] } => {
  const machines = blocks.findIndex((block) => block.kind === 'computer' && block.nodeId !== null);
  const isShared = (block: SessionSidebarBlock, index: number): boolean => (machines < 0 || index < machines)
    && (block.kind === 'chats' || block.kind === 'pinned' || (block.kind === 'custom' && !isFocusBlock(block)));
  const focus = blocks.filter(isFocusBlock);
  return { shared: blocks.filter(isShared), panel: focus.length > 0 ? focus : blocks.filter((block, index) => !isShared(block, index)) };
};

/** The panel's blocks while the switcher shows one project: that project in the place of all of them. */
export const arrangeForOneProject = (blocks: readonly SessionSidebarBlock[]): readonly SessionSidebarBlock[] => (
  blocks.some((block) => block.kind === 'projects') ? [{ kind: 'projects' }] : blocks
);

export const sidebarComputerKey = (nodeId: string | null): `computer:${string}` => `computer:${nodeId ?? 'hub'}`;

export const headedMachineOf = ({ blocks, separateMachineIds, machineNodes }: Pick<SessionSidebarRowModelArgs, 'blocks' | 'separateMachineIds' | 'machineNodes'>, serverId: string | null): string | undefined => {
  if (!serverId) return undefined;
  if (separateMachineIds) return separateMachineIds.find((nodeId) => machineNodes?.get(nodeId)?.serverId === serverId);
  return blocks?.flatMap((block) => (block.kind === 'computer' && block.nodeId ? [block.nodeId] : [])).find((nodeId) => machineNodes?.get(nodeId)?.serverId === serverId);
};

export const machineChatGroupsOf = (blocks: readonly SessionSidebarBlock[] | undefined, nodeId?: string | null): SessionGroup[] => (
  blocks?.flatMap((block) => (block.kind === 'chats' && block.machine && (nodeId === undefined || block.machine.nodeId === nodeId) ? [block.machine.group] : [])) ?? []
);

type ComputerHeadingArgs = Pick<SessionSidebarRowModelArgs, 'collapsedActivities' | 'sections' | 'chatGroup' | 'blocks' | 'sharedBlocks' | 'pinnedItems' | 'pinnedWorktrees' | 'workEntries'>;

const pinnedEntriesOf = (
  block: Extract<SessionSidebarBlock, { kind: 'pinned' }>,
  args: Pick<ComputerHeadingArgs, 'pinnedItems' | 'pinnedWorktrees'>,
): readonly SessionSidebarWorkEntry[] => (
  block.machine?.entries ?? [
    ...(args.pinnedItems ?? []).map((item): SessionSidebarWorkEntry => ({ kind: 'session', item })),
    ...(args.pinnedWorktrees ?? []),
  ]
);

const hiddenWorkEntriesOf = (
  blocks: readonly SessionSidebarBlock[],
  blockIndex: number,
  args: Pick<ComputerHeadingArgs, 'pinnedItems' | 'pinnedWorktrees' | 'workEntries'>,
): SessionSidebarWorkEntry[] => {
  const entries: SessionSidebarWorkEntry[] = [];
  if (blockIndex < 0) return entries;
  for (let index = blockIndex + 1; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (!block || block.kind === 'computer') break;
    if (block.kind === 'pinned') entries.push(...pinnedEntriesOf(block, args));
    else if (block.kind === 'work') entries.push(...(args.workEntries ?? []));
    else if (block.kind === 'custom') entries.push(...block.entries);
  }
  return entries;
};

const uniqueNodes = (nodes: readonly SessionNode[]): SessionNode[] => {
  const seen = new Set<string>();
  const result: SessionNode[] = [];
  for (const node of nodes) {
    if (seen.has(node.session.id)) continue;
    seen.add(node.session.id);
    result.push(node);
  }
  return result;
};

export const computerHeadingRow = (
  computer: SessionSidebarComputer,
  args: ComputerHeadingArgs,
  blockIndex: number,
): Omit<Extract<SessionSidebarRow, { kind: 'caption' }>, 'estimateSize'> => {
  const { nodeId, name } = computer;
  const caption = sidebarComputerKey(nodeId);
  const collapsed = args.collapsedActivities.has(caption);
  const blocks = args.blocks ?? [];
  const groups = !collapsed ? [] : [
    ...(nodeId === null && args.chatGroup && !args.sharedBlocks ? [args.chatGroup] : []),
    ...machineChatGroupsOf(blocks, nodeId),
    ...args.sections.flatMap((section) => (nodeIdOfLocation(section.project.normalizedPath) === nodeId ? section.groups : [])),
  ];
  const nodes = collapsed
    ? uniqueNodes([
      ...collectGroupActivityNodes(groups),
      ...collectWorkEntryActivityNodes(hiddenWorkEntriesOf(blocks, blockIndex, args)),
    ])
    : [];
  return { kind: 'caption', key: `caption:${caption}`, caption, collapsed, label: name, computer: { nodeId }, collapsedNodes: collapsed ? nodes : undefined };
};
