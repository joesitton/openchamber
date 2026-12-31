import React from 'react';
import { closestCenter, DndContext, type DragEndEvent, type Modifier } from '@dnd-kit/core';
import { horizontalListSortingStrategy, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '@/components/icon/Icon';
import { scrollTabsWithWheel } from '@/components/ui/tab-strip-wheel';
import { useThemeSystem } from '@/contexts/useThemeSystem';
import { useSwitcherRowScroll } from '@/hooks/useSwitcherRowScroll';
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
import { createSidebarProjectsReader, type SidebarProject } from '../projects/sidebarProjects';
import { keepRowInList, ROW_SORT_TRANSITION, useRowDragSensors } from '../rowDrag';
import { clearSidebarFocus, useSwitcherFilter } from '../sections/sectionActions';
import { formatProjectLabel } from '../utils';
import { HiddenProjectCue } from './HiddenProjectCue';
import { EMPTY_PLACE_STATUS, hiddenProjectCue, openProjectMenu, projectLetters, projectTileColors, useProjectSwitcherStore, type ProjectMark } from './projectSwitcherState';
import { showChats, showProject, showSwitcherFilter } from './showProject';
import { MarkDot, SwitcherButton, type SwitcherSide } from './SwitcherButton';
import { rtlRowSortingStrategy } from './rtlRowSorting';
import { SWITCHER_CORNER_CLASS } from './switcherButton.styles';
import { SwitcherStripPages } from './SwitcherPages';

type SwitcherProject = { project: SidebarProject; label: string; letters: string; tileColor: string | undefined; mark: ProjectMark | undefined };

type ProjectFace = Omit<SwitcherProject, 'mark'>;

const useProjectFaces = (): ProjectFace[] => {
  const [readSidebarProjects] = React.useState(createSidebarProjectsReader);
  const projects = useProjectsStore((state) => readSidebarProjects(state.projects));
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

const ProjectButton: React.FC<{ entry: SwitcherProject; pressed: boolean; side: SwitcherSide; names?: boolean }> = ({ entry, pressed, side, names }) => {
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
      named={names ? pressed : undefined}
      data-switcher-project={entry.project.id}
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

const PlaceButtons: React.FC<{ place: string | null | undefined; side: SwitcherSide; names?: boolean }> = ({ place, side, names }) => {
  const { t } = useI18n();
  const showsChats = useSessionDisplayStore((state) => state.showChatsSection);
  const chatsMark = useProjectSwitcherStore((state) => state.status.marks.get(CHATS_PLACE));
  return (
    <>
      <SwitcherButton label={t('sessions.sidebar.header.projectDisplay.all')} pressed={place === null} side={side} named={names ? place === null : undefined} nameClassName="@max-[15rem]:hidden" onClick={() => showProject(null)}>
        <Icon name="apps" className="size-4" />
      </SwitcherButton>
      {showsChats ? (
        <SwitcherButton label={t('sessions.sidebar.activity.chatsTitle')} mark={chatsMark} pressed={place === CHATS_PLACE} side={side} named={names ? place === CHATS_PLACE : undefined} nameClassName="@max-[15rem]:hidden" onClick={() => (place === CHATS_PLACE ? showProject(null) : showChats())}>
          <Icon name="chat-1" className="size-4" />
        </SwitcherButton>
      ) : null}
    </>
  );
};

const FilterButtons: React.FC<{ place: string | null; side: SwitcherSide; names?: boolean }> = ({ place, side, names }) => {
  const { t } = useI18n();
  const filter = useSwitcherFilter();
  const listsTabs = useSidebarListsTabs();
  const listsSessions = !useUIStore(isSidebarOnFiles);
  const showsEveryTab = usePressedPlace(place) === undefined;
  const { needs, running } = useProjectSwitcherStore((state) => state.status.places.get(place) ?? EMPTY_PLACE_STATUS);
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
        <SwitcherButton label={t('sessions.sidebar.switcher.tabs')} named={names ? showsEveryTab : undefined} {...propsOf('tabs')}>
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

const moveProject = ({ active, over }: DragEndEvent): void => {
  if (over) useProjectsStore.getState().moveProject(String(active.id), String(over.id));
};

const keepInRow: Modifier = ({ transform }) => ({ ...transform, y: 0 });
const ROW_MODIFIERS = [keepInRow];
const STRIP_MODIFIERS = [keepRowInList];

export const ProjectSwitcherRow: React.FC<{ filesActionsRef?: React.Ref<HTMLDivElement> }> = ({ filesActionsRef }) => {
  const { t, direction } = useI18n();
  const entries = useSwitcherProjects();
  const place = useShownPlace();
  const pressedPlace = usePressedPlace(place);
  const sensors = useRowDragSensors();
  const { rowRef, onScroll, hidden, showHidden } = useSwitcherRowScroll(pressedPlace, entries.map((entry) => entry.project.id).join('\n'));
  const names = !filesActionsRef;
  const cueOf = (nearestFirst: readonly string[]) => {
    const cue = hiddenProjectCue(nearestFirst.flatMap((id) => entries.find((entry) => entry.project.id === id) ?? []));
    return cue && { projectId: cue.project.id, label: cue.label, mark: cue.mark };
  };
  return (
    <div className="@container flex shrink-0 flex-col gap-0.5 px-2.5 pb-3 pt-[3px]">
      <div className="ms-[3px] flex h-7 gap-0.5">
        <PlaceButtons place={pressedPlace} side="bottom" names={names} />
        <div className="relative min-w-0 flex-1">
          <div
            ref={rowRef}
            role="group"
            aria-label={t('sessions.sidebar.activity.projectsTitle')}
            onScroll={onScroll}
            onWheel={scrollTabsWithWheel}
            className="scrollbar-hidden overflow-x-auto [mask-image:linear-gradient(var(--oc-to-inline-end),transparent,#000_var(--fade-start,0px),#000_calc(100%-var(--fade-end,0px)),transparent)]"
          >
            <div className="flex w-max gap-0.5 overflow-clip">
              <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={ROW_MODIFIERS} onDragEnd={moveProject}>
                <SortableContext items={entries.map((entry) => entry.project.id)} strategy={direction === 'rtl' ? rtlRowSortingStrategy : horizontalListSortingStrategy}>
                  {entries.map((entry) => <ProjectButton key={entry.project.id} entry={entry} pressed={entry.project.id === pressedPlace} side="bottom" names={names} />)}
                </SortableContext>
              </DndContext>
            </div>
          </div>
          <HiddenProjectCue cue={cueOf([...hidden.before].reverse())} edge="start" onShow={showHidden} />
          <HiddenProjectCue cue={cueOf(hidden.after)} edge="end" onShow={showHidden} />
        </div>
        {filesActionsRef ? null : <FilterButtons place={place} side="bottom" names />}
      </div>
      {filesActionsRef ? (
        <div className="ms-[3px] flex h-7 items-center gap-0.5">
          <PlaceName place={place} entries={entries} />
          <div ref={filesActionsRef} className="flex shrink-0" />
        </div>
      ) : null}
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
      <div role="group" aria-label={t('sessions.sidebar.activity.projectsTitle')} className="scrollbar-hidden flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto py-0.5">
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
