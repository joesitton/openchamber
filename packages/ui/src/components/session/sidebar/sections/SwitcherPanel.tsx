import React from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { Icon } from '@/components/icon/Icon';
import { Button } from '@/components/ui/button';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { Switch } from '@/components/ui/switch';
import { useI18n } from '@/lib/i18n';
import { createSidebarSectionFromTemplate, type CustomSidebarSection } from '@/lib/sidebarSections';
import { cn } from '@/lib/utils';
import { resolveProjectSwitcher, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useArrangedSidebarPages } from '../pages/useSidebarPages';
import {
  canAddSidebarSection,
  deleteSidebarSection,
  editSection,
  saveSidebarSections,
  setChatsShown,
  setPinnedShown,
  setSidebarSectionHidden,
  setSwitcherPageShown,
} from './sectionActions';
import { isPinListSection } from './sectionMembership';
import { FlatListRow, PageRows, PinListRows, ShownRow, SortableList, SortableRow, SwitcherBatchSizeRows } from './SidebarPanelRows';

const SUBHEAD_CLASS = 'flex min-h-6 items-center justify-between gap-2 ps-2 typography-micro text-muted-foreground';

const CustomRow: React.FC<{ section: CustomSidebarSection }> = ({ section }) => {
  const { t } = useI18n();
  const shown = useSessionDisplayStore((state) => !state.hiddenSections.includes(section.id));
  const { id, name } = section;
  return (
    <SortableRow id={id} className="flex min-h-8 items-center gap-1.5 py-1 ps-2 pe-1">
      <span className={cn('min-w-0 flex-1 truncate typography-ui-label', shown ? 'text-foreground' : 'text-muted-foreground')} dir="auto">{name}</span>
      <Button variant="ghost" size="icon" className="size-6" aria-label={t('sessions.sidebar.sections.edit', { name })} onClick={() => editSection(section, false)}>
        <Icon name="edit" className="size-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="size-6" aria-label={t('sessions.sidebar.sections.delete', { name })} onClick={() => deleteSidebarSection(id)}>
        <Icon name="delete-bin" className="size-3.5" />
      </Button>
      <Switch size="sm" checked={shown} onCheckedChange={(next) => setSidebarSectionHidden(id, !next)} aria-label={t('sessions.sidebar.sections.show', { name })} />
    </SortableRow>
  );
};

export const SwitcherPanel: React.FC = () => {
  const { t } = useI18n();
  const sections = useSessionDisplayStore((state) => state.sections);
  const showPinned = useSessionDisplayStore((state) => state.showPinnedSection);
  const showChats = useSessionDisplayStore((state) => state.showChatsSection);
  const hiddenPages = useSessionDisplayStore((state) => state.hiddenPages);
  const pagesHidden = useSessionDisplayStore((state) => state.hiddenSections.includes('pages'));
  const pages = useArrangedSidebarPages(true);
  const footerPages = useSessionDisplayStore((state) => resolveProjectSwitcher(state) === 'row');
  const pageIds = pages.map((page) => page.id);
  const groups = sections.filter((entry) => (entry.kind === 'custom' ? entry.grouping === 'project' : entry.id === 'projects'));
  const pinSections = sections.filter((entry): entry is CustomSidebarSection => entry.kind === 'custom' && isPinListSection(entry));
  const reorder = (ids: readonly string[]) => (from: number, to: number): void => {
    const index = (id: string | undefined): number => sections.findIndex((entry) => entry.id === id);
    saveSidebarSections(arrayMove(sections, index(ids[from]), index(ids[to])));
  };
  const groupIds = groups.map((entry) => entry.id);
  const pinIds = pinSections.map((entry) => entry.id);
  return (
    <ScrollableOverlay outerClassName="min-h-0" className="flex flex-col gap-3 p-3" disableHorizontal>
      <span className="typography-ui-label font-medium text-foreground">{t('sessions.sidebar.panel.title')}</span>
      <div className="flex flex-col gap-0.5">
        <span className={SUBHEAD_CLASS}>{t('sessions.sidebar.panel.shown')}</span>
        <ShownRow icon={<Icon name="pushpin" className="size-3.5" />} label={t('sessions.sidebar.activity.pinnedTitle')} shown={showPinned} onChange={setPinnedShown} />
        <ShownRow icon={<Icon name="chat-1" className="size-3.5" />} label={t('sessions.sidebar.activity.chatsTitle')} shown={showChats} onChange={setChatsShown} />
        <PageRows
          pages={pages}
          restLabel={t(footerPages ? 'sessions.sidebar.pages.footer' : 'sessions.sidebar.activity.pagesTitle')}
          isShown={(id) => !pagesHidden && !hiddenPages.includes(id)}
          setShown={(id, shown) => setSwitcherPageShown(id, shown, pageIds)}
        />
      </div>
      <div className="flex flex-col gap-0.5">
        <div className={SUBHEAD_CLASS}>
          {t('sessions.sidebar.panel.groups')}
          <Button
            variant="ghost"
            size="xs"
            disabled={!canAddSidebarSection(sections)}
            onClick={() => editSection(createSidebarSectionFromTemplate('projects', t('sessions.sidebar.sections.template.projects')), true)}
          >
            <Icon name="add" className="size-3.5" />
            {t('sessions.sidebar.panel.newGroup')}
          </Button>
        </div>
        {groups.length > 1 ? (
          <SortableList ids={groupIds} onReorder={reorder(groupIds)}>
            {groups.map((entry) => (entry.kind === 'custom' ? <CustomRow key={entry.id} section={entry} /> : (
              <SortableRow key={entry.id} id={entry.id} className="flex min-h-8 items-center py-1 ps-2 pe-1">
                <span className="min-w-0 flex-1 truncate typography-ui-label text-foreground">{t('sessions.sidebar.panel.otherProjects')}</span>
              </SortableRow>
            )))}
          </SortableList>
        ) : null}
      </div>
      {pinSections.length > 0 ? (
        <SortableList ids={pinIds} onReorder={reorder(pinIds)}>
          {pinSections.map((section) => <CustomRow key={section.id} section={section} />)}
        </SortableList>
      ) : null}
      <PinListRows />
      <FlatListRow />
      <div className="flex flex-col gap-0.5">
        <span className={SUBHEAD_CLASS}>{t('sessions.sidebar.sections.batchSize')}</span>
        <SwitcherBatchSizeRows />
      </div>
    </ScrollableOverlay>
  );
};
