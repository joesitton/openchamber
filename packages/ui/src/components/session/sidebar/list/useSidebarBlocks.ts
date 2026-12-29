import React from 'react';
import { useI18n } from '@/lib/i18n';
import type { SwitcherPanel } from '@/lib/sidebarSections';
import type { ProjectSection } from '../projects/sessionProjectRender';
import { buildSidebarBlocks } from '../sections/sidebarComputers';
import { ACTIVITY_TITLE_KEY } from '../sessionSidebarActivityLabels';
import { arrangeForSwitcher, type SessionSidebarBlock } from '../sessionSidebarBlocks';

type BlockSources = Omit<Parameters<typeof buildSidebarBlocks>[0], 'names' | 'pages'>;

export const useSidebarBlocks = ({ sections, computers, membership, chatGroups, entriesById, focusPending, pages, hubName, panel, namesPlace, oneProject, quietProjectIds }: BlockSources & {
  pages: readonly { id: string; open: boolean }[];
  hubName: string | undefined;
  panel: SwitcherPanel | undefined;
  namesPlace: boolean;
  oneProject: boolean;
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
  return React.useMemo(() => (panel ? arrangeForSwitcher(blocks, {
    panel, namesPlace, oneProject, quiet: { name: t('sessions.sidebar.switcher.quietProjects'), projectIds: quietProjectIds },
  }) : blocks), [blocks, namesPlace, oneProject, panel, quietProjectIds, t]);
};

export const pickSingleProject = (sections: readonly ProjectSection[], wantedIds: readonly (string | null)[]): string | null => (
  wantedIds.find((id) => sections.some((section) => section.project.id === id)) ?? sections[0]?.project.id ?? null
);
