import React from 'react';
import { DndContext, type DragEndEvent, type Modifier } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '@/components/icon/Icon';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useThemeSystem } from '@/contexts/useThemeSystem';
import { useElementSize } from '@/hooks/useElementSize';
import type { ProjectEntry } from '@/lib/api/types';
import { useI18n } from '@/lib/i18n';
import { PROJECT_ICON_MAP, ProjectIconImage, resolveProjectColor } from '@/lib/projectMeta';
import { useSidebarListsTabs } from '@/lib/sessionTabsPlace';
import { useTabsFollowSidebar } from '@/lib/sessionTabView';
import { CHATS_PLACE, type SwitcherFilter } from '@/lib/sidebarSections';
import { cn, formatDirectoryName } from '@/lib/utils';
import { isSidebarOnFiles } from '@/lib/workspace/fileTreePlace';
import { useDirectoryStore } from '@/stores/useDirectoryStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useUIStore } from '@/stores/useUIStore';
import { sortProjectsByOrder } from '../list/projectSort';
import { keepRowInList, ROW_SORT_TRANSITION, useRowDragSensors } from '../rowDrag';
import { clearSidebarFocus, useSwitcherFilter } from '../sections/sectionActions';
import { formatProjectLabel } from '../utils';
import { EMPTY_PLACE_STATUS, openProjectMenu, projectLetters, projectTileColors, splitSwitcherRow, useProjectSwitcherStore, type ProjectMark } from './projectSwitcherState';
import { showChats, showProject, showSwitcherFilter, startNewChat } from './showProject';
import { MarkDot, MarkName, SwitcherButton, type SwitcherSide } from './SwitcherButton';
import { MARK_TEXT_CLASS, SWITCHER_BUTTON_CLASS, SWITCHER_CORNER_CLASS } from './switcherButton.styles';
import { SwitcherStripPages } from './SwitcherPages';

type SwitcherProject = { project: ProjectEntry; label: string; letters: string; tileColor: string | undefined; mark: ProjectMark | undefined };

type ProjectFace = Omit<SwitcherProject, 'mark'>;

const useProjectFaces = (): ProjectFace[] => {
  const projects = useProjectsStore((state) => state.projects);
  const manualOrder = useProjectsStore((state) => state.manualProjectOrder);
  const homeDirectory = useDirectoryStore((state) => state.homeDirectory);
  return React.useMemo(() => {
    const labelled = sortProjectsByOrder(projects, 'manual', manualOrder).map((project) => ({
      project,
      label: formatProjectLabel(project.label?.trim() || formatDirectoryName(project.path, homeDirectory) || project.path),
    }));
    const labels = labelled.map((entry) => entry.label);
    const tileColors = projectTileColors(projects);
    return labelled.map((entry) => ({ ...entry, letters: projectLetters(entry.label, labels), tileColor: tileColors.get(entry.project.id) }));
  }, [homeDirectory, manualOrder, projects]);
};

const useSwitcherProjects = (): SwitcherProject[] => {
  const faces = useProjectFaces();
  const marks = useProjectSwitcherStore((state) => state.status.marks);
  return React.useMemo(() => faces.map((entry) => ({ ...entry, mark: marks.get(entry.project.id) })), [faces, marks]);
};

const ProjectGlyph: React.FC<{ entry: ProjectFace }> = ({ entry: { project, letters, tileColor } }) => {
  const { currentTheme } = useThemeSystem();
  const iconName = project.icon ? PROJECT_ICON_MAP[project.icon] : null;
  const color = resolveProjectColor(project.color);
  const tile = color ?? tileColor;
  const glyph = iconName
    ? <Icon name={iconName} className="size-4 shrink-0" style={color ? { color } : undefined} />
    : (
      <span
        aria-hidden="true"
        className="inline-flex size-[18px] shrink-0 items-center justify-center rounded-[5px] text-[9px] font-bold leading-none"
        style={{ backgroundColor: `color-mix(in srgb, ${tile} 24%, transparent)`, color: `color-mix(in oklab, ${tile} 62%, var(--foreground))` }}
      >
        {letters}
      </span>
    );
  if (!project.iconImage) return glyph;
  return (
    <span className="inline-flex size-4 shrink-0 items-center justify-center overflow-hidden rounded-[3px]" style={project.iconBackground ? { backgroundColor: project.iconBackground } : undefined}>
      <ProjectIconImage
        project={{ id: project.id, iconImage: project.iconImage }}
        options={{ themeVariant: currentTheme.metadata.variant, iconColor: currentTheme.colors.surface.foreground }}
        className="h-full w-full object-contain"
        fallback={glyph}
      />
    </span>
  );
};

export const ProjectMarkById: React.FC<{ projectId: string }> = ({ projectId }) => {
  const entry = useProjectFaces().find(({ project }) => project.id === projectId);
  return entry ? <ProjectGlyph entry={entry} /> : <Icon name="folder" className="size-4 text-muted-foreground" />;
};

const usePressedPlace = (place: string | null): string | null | undefined => {
  const filter = useSwitcherFilter();
  const followsSidebar = useTabsFollowSidebar();
  const isOnFiles = useUIStore(isSidebarOnFiles);
  return filter === 'tabs' && !followsSidebar && !isOnFiles ? undefined : place;
};

const useShownPlace = (): string | null => {
  const chosen = useSessionDisplayStore((state) => state.switcherProjectId);
  const showsChats = useSessionDisplayStore((state) => state.showChatsSection);
  const isProject = useProjectsStore((state) => state.projects.some((project) => project.id === chosen));
  return isProject || (chosen === CHATS_PLACE && showsChats) ? chosen : null;
};

const ProjectButton: React.FC<{ entry: SwitcherProject; pressed: boolean; side: SwitcherSide }> = ({ entry, pressed, side }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: entry.project.id, transition: ROW_SORT_TRANSITION });
  return (
    <SwitcherButton
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role={undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(isDragging && 'z-10 cursor-grabbing')}
      label={entry.label}
      pressed={pressed}
      mark={entry.mark}
      side={side}
      onClick={() => showProject(pressed ? null : entry.project.id)}
      onContextMenu={(event) => {
        event.preventDefault();
        openProjectMenu({ projectId: entry.project.id, anchor: event.currentTarget });
      }}
    >
      <ProjectGlyph entry={entry} />
    </SwitcherButton>
  );
};

const PlaceButtons: React.FC<{ place: string | null | undefined; side: SwitcherSide }> = ({ place, side }) => {
  const { t } = useI18n();
  const showsChats = useSessionDisplayStore((state) => state.showChatsSection);
  const chatsMark = useProjectSwitcherStore((state) => state.status.marks.get(CHATS_PLACE));
  return (
    <>
      <SwitcherButton label={t('sessions.sidebar.header.projectDisplay.all')} pressed={place === null} side={side} onClick={() => showProject(null)}>
        <Icon name="apps" className="size-4" />
      </SwitcherButton>
      {showsChats ? (
        <SwitcherButton label={t('sessions.sidebar.activity.chatsTitle')} mark={chatsMark} pressed={place === CHATS_PLACE} side={side} onClick={() => (place === CHATS_PLACE ? showProject(null) : showChats())}>
          <Icon name="chat-1" className="size-4" />
        </SwitcherButton>
      ) : null}
    </>
  );
};

const FilterButtons: React.FC<{ place: string | null; side: SwitcherSide }> = ({ place, side }) => {
  const { t } = useI18n();
  const filter = useSwitcherFilter();
  const listsTabs = useSidebarListsTabs();
  const listsSessions = !useUIStore(isSidebarOnFiles);
  const showPinned = useSessionDisplayStore((state) => state.showPinnedSection);
  const { needs, running, pinned } = useProjectSwitcherStore((state) => state.status.places.get(place) ?? EMPTY_PLACE_STATUS);
  const activeLabel = [
    t('sessions.sidebar.switcher.active'),
    ...(needs > 0 ? [`${t('sessions.sidebar.switcher.needsYou')} ${needs}`] : []),
    ...(running > 0 ? [`${t('sessions.sidebar.sections.state.running')} ${running}`] : []),
  ].join(' · ');
  const propsOf = (id: SwitcherFilter) => {
    const pressed = filter === id && listsSessions;
    return { pressed, side, onClick: () => (pressed ? clearSidebarFocus() : showSwitcherFilter(id)) };
  };
  return (
    <>
      {listsTabs ? (
        <SwitcherButton label={t('sessions.sidebar.switcher.tabs')} {...propsOf('tabs')}>
          <Icon name="file-copy" className="size-4" />
        </SwitcherButton>
      ) : null}
      <SwitcherButton label={activeLabel} {...propsOf('active')}>
        <Icon name="pulse" className="size-4" />
        {needs > 0 ? (
          <span aria-hidden="true" className="absolute inset-e-0 top-0 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--status-warning)] px-0.5 text-[9px] font-bold leading-none tabular-nums text-background">
            {needs > 99 ? '99+' : needs}
          </span>
        ) : null}
        {needs === 0 && running > 0 ? <MarkDot mark="running" className={SWITCHER_CORNER_CLASS} /> : null}
      </SwitcherButton>
      {showPinned ? (
        <SwitcherButton label={t('sessions.sidebar.activity.pinnedTitle')} mark={pinned ?? undefined} {...propsOf('pinned')}>
          <Icon name="pushpin" className="size-4" />
        </SwitcherButton>
      ) : null}
    </>
  );
};

const PlaceName: React.FC<{ place: string | null; entries: readonly SwitcherProject[] }> = ({ place, entries }) => {
  const { t } = useI18n();
  const showsEveryTab = usePressedPlace(place) === undefined;
  const placeName = place === CHATS_PLACE
    ? t('sessions.sidebar.activity.chatsTitle')
    : entries.find((entry) => entry.project.id === place)?.label ?? t('sessions.sidebar.header.projectDisplay.all');
  const name = showsEveryTab ? t('sessions.sidebar.switcher.tabs') : placeName;
  return <span dir="auto" className="min-w-0 flex-1 truncate ps-[5px] text-start typography-ui-label font-medium text-foreground">{name}</span>;
};

const NewChatButton: React.FC = () => {
  const { t } = useI18n();
  return (
    <SwitcherButton label={t('sessions.sidebar.header.actions.newSession')} side="bottom" onClick={() => startNewChat()}>
      <Icon name="add" className="size-4" />
    </SwitcherButton>
  );
};

const moveProject = ({ active, over }: DragEndEvent): void => {
  if (over) useProjectsStore.getState().moveProject(String(active.id), String(over.id));
};

const keepInRow: Modifier = ({ transform }) => ({ ...transform, y: 0 });
const ROW_MODIFIERS = [keepInRow];
const STRIP_MODIFIERS = [keepRowInList];

const strongestMark = (entries: readonly SwitcherProject[]): ProjectMark | undefined => (
  (['needs', 'failed', 'running', 'unread'] as const).find((mark) => entries.some((entry) => entry.mark === mark))
);

const MoreProjects: React.FC<{ entries: readonly SwitcherProject[] }> = ({ entries }) => {
  const { t } = useI18n();
  const mark = strongestMark(entries);
  const label = t('sessions.sidebar.switcher.more');
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button type="button" className={cn(SWITCHER_BUTTON_CLASS, 'ms-auto text-[0.6875rem] font-semibold tabular-nums', mark && MARK_TEXT_CLASS[mark])}>
              <span dir="ltr">+{entries.length}</span>
              <span className="sr-only">{label}</span>
              {mark ? <MarkName mark={mark} /> : null}
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={4}>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-60 overflow-hidden p-0">
        <ScrollableOverlay useScrollShadow scrollShadowSize={28} disableHorizontal outerClassName="max-h-[min(360px,var(--available-height))]" className="p-1">
          {entries.map((entry) => (
            <DropdownMenuItem key={entry.project.id} onClick={() => showProject(entry.project.id)} className="flex items-center gap-2">
              <span className="inline-flex size-[18px] shrink-0 items-center justify-center"><ProjectGlyph entry={entry} /></span>
              <span className="min-w-0 flex-1 truncate" dir="auto">{entry.label}</span>
              {entry.mark ? <><MarkDot mark={entry.mark} /><MarkName mark={entry.mark} /></> : null}
            </DropdownMenuItem>
          ))}
        </ScrollableOverlay>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export const ProjectSwitcherRow: React.FC<{ filesActionsRef?: React.Ref<HTMLDivElement> }> = ({ filesActionsRef }) => {
  const { t } = useI18n();
  const entries = useSwitcherProjects();
  const quietProjectIds = useProjectSwitcherStore((state) => state.status.quietProjectIds);
  const place = useShownPlace();
  const pressedPlace = usePressedPlace(place);
  const filter = useSwitcherFilter();
  const sensors = useRowDragSensors();
  const [rowRef, rowSize] = useElementSize<HTMLDivElement>();
  const { shown, rest } = splitSwitcherRow(entries, quietProjectIds, rowSize, place);
  return (
    <div className="flex shrink-0 flex-col gap-0.5 px-2.5 pb-3 pt-[3px]">
      <div role="group" aria-label={t('sessions.sidebar.activity.projectsTitle')} className="ms-[3px] flex h-7 gap-0.5">
        <PlaceButtons place={pressedPlace} side="bottom" />
        <div ref={rowRef} className="flex min-w-0 flex-1 gap-0.5 overflow-hidden">
          <DndContext sensors={sensors} modifiers={ROW_MODIFIERS} onDragEnd={moveProject}>
            <SortableContext items={shown.map((entry) => entry.project.id)} strategy={rectSortingStrategy}>
              {shown.map((entry) => <ProjectButton key={entry.project.id} entry={entry} pressed={entry.project.id === pressedPlace} side="bottom" />)}
            </SortableContext>
          </DndContext>
          {rest.length > 0 ? <MoreProjects entries={rest} /> : null}
        </div>
      </div>
      <div className="ms-[3px] flex h-7 items-center gap-0.5">
        <PlaceName place={place} entries={entries} />
        {filesActionsRef ? <div ref={filesActionsRef} className="flex shrink-0" /> : (
          <>
            {place === CHATS_PLACE && filter !== 'tabs' ? <NewChatButton /> : null}
            <FilterButtons place={place} side="bottom" />
          </>
        )}
      </div>
    </div>
  );
};

export const ProjectSwitcherStrip: React.FC<{ footer: React.ReactNode }> = ({ footer }) => {
  const { t } = useI18n();
  const entries = useSwitcherProjects();
  const place = useShownPlace();
  const pressedPlace = usePressedPlace(place);
  const sensors = useRowDragSensors();
  return (
    <div className="flex w-11 shrink-0 flex-col items-center gap-3 bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] py-2">
      <div className="flex shrink-0 flex-col gap-0.5">
        <FilterButtons place={place} side="right" />
      </div>
      <div role="group" aria-label={t('sessions.sidebar.activity.projectsTitle')} className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto py-0.5 [scrollbar-width:none]">
        <PlaceButtons place={pressedPlace} side="right" />
        <DndContext sensors={sensors} modifiers={STRIP_MODIFIERS} onDragEnd={moveProject}>
          <SortableContext items={entries.map((entry) => entry.project.id)} strategy={verticalListSortingStrategy}>
            {entries.map((entry) => <ProjectButton key={entry.project.id} entry={entry} pressed={entry.project.id === pressedPlace} side="right" />)}
          </SortableContext>
        </DndContext>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-0.5"><SwitcherStripPages />{footer}</div>
    </div>
  );
};
