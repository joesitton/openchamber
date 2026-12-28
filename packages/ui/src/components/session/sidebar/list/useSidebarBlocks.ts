import React from 'react';
import { useI18n } from '@/lib/i18n';
import type { SwitcherView } from '@/lib/sidebarSections';
import type { ProjectSection } from '../projects/sessionProjectRender';
import { buildSidebarBlocks } from '../sections/sidebarComputers';
import { ACTIVITY_TITLE_KEY } from '../sessionSidebarActivityLabels';
import { arrangeForSwitcher, type SessionSidebarBlock } from '../sessionSidebarBlocks';

type BlockSources = Omit<Parameters<typeof buildSidebarBlocks>[0], 'names' | 'pages'>;

export const useSidebarBlocks = ({ sections, computers, membership, chatGroups, entriesById, focusPending, pages, hubName, switcherOn, switcherView, oneProject, orderedSections, quietProjectIds }: BlockSources & {
  pages: readonly { id: string; open: boolean }[];
  hubName: string | undefined;
  switcherOn: boolean;
  switcherView: SwitcherView | null;
  oneProject: boolean;
  orderedSections: readonly ProjectSection[];
  quietProjectIds: ReadonlySet<string>;
}): readonly SessionSidebarBlock[] => {
  const { t } = useI18n();
  const pageStates = React.useMemo(() => pages.map((page) => ({ id: page.id, open: page.open })), [pages]);
  const blocks = React.useMemo(() => buildSidebarBlocks({
    sections, computers, membership, chatGroups, entriesById, pages: pageStates, focusPending,
    names: {
      hub: hubName || t('chat.chatInput.machines.thisComputer'),
      machine: t('sessions.sidebar.grouping.machineUnnamed'),
      chats: t(ACTIVITY_TITLE_KEY.chats),
      pinned: t(ACTIVITY_TITLE_KEY.pinned),
      work: t(ACTIVITY_TITLE_KEY.work),
      projects: t(ACTIVITY_TITLE_KEY.timeline),
    },
  }), [chatGroups, computers, entriesById, focusPending, hubName, membership, pageStates, sections, t]);
  return React.useMemo(() => (switcherOn ? arrangeForSwitcher(blocks, {
    view: switcherView, oneProject, orderedProjectIds: orderedSections.map((section) => section.project.id),
    quiet: { name: t('sessions.sidebar.switcher.quietProjects'), projectIds: quietProjectIds },
  }) : blocks), [blocks, oneProject, orderedSections, quietProjectIds, switcherOn, switcherView, t]);
};

export const pickSingleProject = (sections: readonly ProjectSection[], wantedIds: readonly (string | null)[]): string | null => (
  wantedIds.find((id) => sections.some((section) => section.project.id === id)) ?? sections[0]?.project.id ?? null
);
