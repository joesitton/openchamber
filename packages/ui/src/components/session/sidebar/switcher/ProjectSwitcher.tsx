import React from 'react';
import { DndContext, type DragEndEvent, type Modifier } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '@/components/icon/Icon';
import { GuestIcon } from '@/components/layout/GuestRailIcon';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useThemeSystem } from '@/contexts/useThemeSystem';
import { useElementSize } from '@/hooks/useElementSize';
import type { ProjectEntry } from '@/lib/api/types';
import { useI18n, type I18nKey } from '@/lib/i18n';
import { PROJECT_ICON_MAP, ProjectIconImage, resolveProjectColor } from '@/lib/projectMeta';
import type { SwitcherView } from '@/lib/sidebarSections';
import { cn, formatDirectoryName } from '@/lib/utils';
import { useDirectoryStore } from '@/stores/useDirectoryStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useUIStore } from '@/stores/useUIStore';
import { sortProjectsByOrder } from '../list/projectSort';
import { useSwitcherPages } from '../pages/useSidebarPages';
import { keepRowInList, ROW_SORT_TRANSITION, useRowDragSensors } from '../rowDrag';
import { clearSidebarFocus, useSwitcherView } from '../sections/sectionActions';
import { formatProjectLabel } from '../utils';
import { iconSlots, projectLetters, projectTileColors, splitSwitcherRow, useProjectSwitcherStore, type ProjectMark } from './projectSwitcherState';
import { showProject, showSwitcherView } from './showProject';

const MARK_KEY = {
  needs: 'sessions.sidebar.switcher.needsYou',
  failed: 'sessions.sidebar.sections.state.failed',
  running: 'sessions.sidebar.sections.state.running',
  unread: 'sessions.sidebar.sections.state.unread',
} as const satisfies Record<ProjectMark, I18nKey>;

const MARK_CLASS = {
  needs: 'bg-[var(--status-warning)]',
  failed: 'bg-[var(--status-error)]',
  running: 'bg-[var(--status-info)]',
  unread: 'bg-[var(--status-success)]',
} as const satisfies Record<ProjectMark, string>;

const BUTTON_CLASS = 'relative inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-interactive-hover/60 hover:text-foreground oc-control-focus outline-none';
const PRESSED_CLASS = 'oc-selected text-interactive-selection-foreground hover:text-interactive-selection-foreground';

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
    ? <Icon name={iconName} className="size-4" style={color ? { color } : undefined} />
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
    <span className="inline-flex size-4 items-center justify-center overflow-hidden rounded-[3px]" style={project.iconBackground ? { backgroundColor: project.iconBackground } : undefined}>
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

const MarkDot: React.FC<{ mark: ProjectMark; className?: string }> = ({ mark, className }) => (
  <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', MARK_CLASS[mark], className)} />
);

const CORNER_CLASS = 'absolute inset-e-0.5 top-0.5 ring-2 ring-sidebar';

type SwitcherButtonProps = Omit<React.ComponentPropsWithRef<'button'>, 'children'> & {
  label: string;
  pressed?: boolean;
  mark?: ProjectMark;
  side: 'bottom' | 'right';
  children: React.ReactNode;
};

const SwitcherButton: React.FC<SwitcherButtonProps> = ({ label, pressed, mark, side, children, className, ...button }) => {
  const { t } = useI18n();
  const name = mark ? `${label} · ${t(MARK_KEY[mark])}` : label;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" {...button} aria-label={name} aria-pressed={pressed} className={cn(BUTTON_CLASS, pressed && PRESSED_CLASS, className)}>
          {children}
          {mark ? <MarkDot mark={mark} className={CORNER_CLASS} /> : null}
        </button>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={4}>{name}</TooltipContent>
    </Tooltip>
  );
};

const useShownProjectId = (entries: readonly SwitcherProject[]): string | null => {
  const chosen = useSessionDisplayStore((state) => state.switcherProjectId);
  return entries.some((entry) => entry.project.id === chosen) ? chosen : null;
};

const ProjectButton: React.FC<{ entry: SwitcherProject; pressed: boolean; side: 'bottom' | 'right' }> = ({ entry, pressed, side }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: entry.project.id, transition: ROW_SORT_TRANSITION });
  return (
    <SwitcherButton
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role={undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? 'z-10 cursor-grabbing' : undefined}
      label={entry.label}
      pressed={pressed}
      mark={entry.mark}
      side={side}
      onClick={() => showProject(pressed ? null : entry.project.id)}
    >
      <ProjectGlyph entry={entry} />
    </SwitcherButton>
  );
};

const AllProjectsButton: React.FC<{ pressed: boolean; side: 'bottom' | 'right' }> = ({ pressed, side }) => {
  const { t } = useI18n();
  return (
    <SwitcherButton label={t('sessions.sidebar.header.projectDisplay.all')} pressed={pressed} side={side} onClick={() => showProject(null)}>
      <Icon name="apps" className="size-4" />
    </SwitcherButton>
  );
};

const ViewButtons: React.FC<{ side: 'bottom' | 'right' }> = ({ side }) => {
  const { t } = useI18n();
  const view = useSwitcherView();
  const listsSessions = useUIStore((state) => state.sidebarView !== 'files');
  const showPinned = useSessionDisplayStore((state) => state.showPinnedSection);
  const showChats = useSessionDisplayStore((state) => state.showChatsSection);
  const needs = useProjectSwitcherStore((state) => state.status.needs.length);
  const running = useProjectSwitcherStore((state) => state.status.running);
  const pinnedMark = useProjectSwitcherStore((state) => state.status.pinned);
  const chatsMark = useProjectSwitcherStore((state) => state.status.chats);
  const activeLabel = [
    t('sessions.sidebar.switcher.active'),
    ...(needs > 0 ? [`${t('sessions.sidebar.switcher.needsYou')} ${needs}`] : []),
    ...(running > 0 ? [`${t('sessions.sidebar.sections.state.running')} ${running}`] : []),
  ].join(' · ');
  const propsOf = (id: SwitcherView) => {
    const pressed = view === id && listsSessions;
    return { pressed, side, onClick: () => (pressed ? clearSidebarFocus() : showSwitcherView(id)) };
  };
  return (
    <>
      <SwitcherButton label={activeLabel} {...propsOf('active')}>
        <Icon name="pulse" className="size-4" />
        {needs > 0 ? (
          <span aria-hidden="true" className="absolute inset-e-0 top-0 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--status-warning)] px-0.5 text-[9px] font-bold leading-none tabular-nums text-background">
            {needs > 99 ? '99+' : needs}
          </span>
        ) : null}
        {needs === 0 && running > 0 ? <MarkDot mark="running" className={CORNER_CLASS} /> : null}
      </SwitcherButton>
      {showPinned ? (
        <SwitcherButton label={t('sessions.sidebar.activity.pinnedTitle')} mark={pinnedMark ?? undefined} {...propsOf('pinned')}>
          <Icon name="pushpin" className="size-4" />
        </SwitcherButton>
      ) : null}
      {showChats ? (
        <SwitcherButton label={t('sessions.sidebar.activity.chatsTitle')} mark={chatsMark ?? undefined} {...propsOf('chats')}>
          <Icon name="chat-1" className="size-4" />
        </SwitcherButton>
      ) : null}
    </>
  );
};

const moveProject = ({ active, over }: DragEndEvent): void => {
  if (!over || active.id === over.id) return;
  const { projects, reorderProjects } = useProjectsStore.getState();
  const from = projects.findIndex((project) => project.id === active.id);
  const to = projects.findIndex((project) => project.id === over.id);
  if (from >= 0 && to >= 0) reorderProjects(from, to);
};

const keepInRow: Modifier = ({ transform }) => ({ ...transform, y: 0 });
const ROW_MODIFIERS = [keepInRow];
const STRIP_MODIFIERS = [keepRowInList];

const strongestMark = (entries: readonly SwitcherProject[]): ProjectMark | undefined => (
  (['needs', 'failed', 'running', 'unread'] as const).find((mark) => entries.some((entry) => entry.mark === mark))
);

const MoreProjects: React.FC<{ entries: readonly SwitcherProject[]; shownProjectId: string | null }> = ({ entries, shownProjectId }) => {
  const { t } = useI18n();
  const current = entries.find((entry) => entry.project.id === shownProjectId);
  const mark = strongestMark(entries);
  const label = current?.label ?? t('sessions.sidebar.switcher.more');
  const name = mark ? `${label} · ${t(MARK_KEY[mark])}` : label;
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={name} className={cn(BUTTON_CLASS, current && PRESSED_CLASS)}>
              {current ? <ProjectGlyph entry={current} /> : <Icon name="more" className="size-4" />}
              {mark ? <MarkDot mark={mark} className={CORNER_CLASS} /> : null}
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={4}>{name}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="max-h-[min(360px,var(--available-height))] w-60 overflow-y-auto">
        {entries.map((entry) => (
          <DropdownMenuItem key={entry.project.id} onClick={() => showProject(entry.project.id)} className="flex items-center gap-2">
            <span className="inline-flex size-[18px] shrink-0 items-center justify-center"><ProjectGlyph entry={entry} /></span>
            <span className="min-w-0 flex-1 truncate" dir="auto">{entry.label}</span>
            {entry.mark ? <><MarkDot mark={entry.mark} /><span className="sr-only">{t(MARK_KEY[entry.mark])}</span></> : null}
            {entry.project.id === shownProjectId ? <Icon name="check" className="size-4 shrink-0" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export const ProjectSwitcherRow: React.FC = () => {
  const { t } = useI18n();
  const entries = useSwitcherProjects();
  const quietProjectIds = useProjectSwitcherStore((state) => state.status.quietProjectIds);
  const shownProjectId = useShownProjectId(entries);
  const focused = useSwitcherView() !== null;
  const sensors = useRowDragSensors();
  const [rowRef, rowSize] = useElementSize<HTMLDivElement>();
  const { shown, rest } = splitSwitcherRow(entries, quietProjectIds, rowSize);
  return (
    <div role="group" aria-label={t('sessions.sidebar.activity.projectsTitle')} className="flex shrink-0 flex-col gap-0.5 px-2.5 pb-1 pt-[3px]">
      <div className="flex h-7 gap-0.5">
        <AllProjectsButton pressed={shownProjectId === null && !focused} side="bottom" />
        <ViewButtons side="bottom" />
      </div>
      <div ref={rowRef} className="flex h-7 gap-0.5 overflow-hidden">
        <DndContext sensors={sensors} modifiers={ROW_MODIFIERS} onDragEnd={moveProject}>
          <SortableContext items={shown.map((entry) => entry.project.id)} strategy={rectSortingStrategy}>
            {shown.map((entry) => <ProjectButton key={entry.project.id} entry={entry} pressed={entry.project.id === shownProjectId && !focused} side="bottom" />)}
          </SortableContext>
        </DndContext>
        {rest.length > 0 ? <MoreProjects entries={rest} shownProjectId={focused ? null : shownProjectId} /> : null}
      </div>
    </div>
  );
};

export const ProjectSwitcherStrip: React.FC<{ footer: React.ReactNode }> = ({ footer }) => {
  const { t } = useI18n();
  const entries = useSwitcherProjects();
  const shownProjectId = useShownProjectId(entries);
  const focused = useSwitcherView() !== null;
  const sensors = useRowDragSensors();
  const pages = useSwitcherPages(true).global;
  return (
    <div className="flex w-11 shrink-0 flex-col items-center gap-3 bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] py-2">
      {pages.length > 0 ? (
        <div className="flex shrink-0 flex-col gap-0.5">
          {pages.map((page) => (
            <SwitcherButton key={page.id} label={page.label} pressed={page.open} side="right" onClick={page.toggle}>
              <GuestIcon icon={page.icon} iconSrc={page.iconSrc ?? undefined} className="size-4" />
            </SwitcherButton>
          ))}
        </div>
      ) : null}
      <div role="group" aria-label={t('sessions.sidebar.activity.projectsTitle')} className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto py-0.5 [scrollbar-width:none]">
        <AllProjectsButton pressed={shownProjectId === null && !focused} side="right" />
        <ViewButtons side="right" />
        <span aria-hidden="true" className="h-1.5 shrink-0" />
        <DndContext sensors={sensors} modifiers={STRIP_MODIFIERS} onDragEnd={moveProject}>
          <SortableContext items={entries.map((entry) => entry.project.id)} strategy={verticalListSortingStrategy}>
            {entries.map((entry) => <ProjectButton key={entry.project.id} entry={entry} pressed={entry.project.id === shownProjectId && !focused} side="right" />)}
          </SortableContext>
        </DndContext>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-0.5">{footer}</div>
    </div>
  );
};

export const SwitcherTopBarPages: React.FC = () => {
  const { t } = useI18n();
  const pages = useSwitcherPages(true).global;
  const [barRef, barSize] = useElementSize<HTMLDivElement>();
  const slots = iconSlots(barSize);
  const shown = pages.length <= slots ? pages : pages.slice(0, Math.max(0, slots - 1));
  const rest = pages.slice(shown.length);
  return (
    <div ref={barRef} className="me-1 flex h-7 min-w-0 flex-1 justify-end gap-0.5 overflow-hidden">
      {shown.map((page) => (
        <SwitcherButton key={page.id} label={page.label} pressed={page.open} side="bottom" onClick={page.toggle} className="app-region-no-drag">
          <GuestIcon icon={page.icon} iconSrc={page.iconSrc ?? undefined} className="size-4" />
        </SwitcherButton>
      ))}
      {rest.length > 0 && slots > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={t('sessions.sidebar.activity.pagesTitle')} className={cn(BUTTON_CLASS, 'app-region-no-drag')}>
              <Icon name="more" className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {rest.map((page) => (
              <DropdownMenuItem key={page.id} onClick={page.toggle} className="flex items-center gap-2">
                <GuestIcon icon={page.icon} iconSrc={page.iconSrc ?? undefined} className="size-4" />
                <span className="min-w-0 flex-1 truncate" dir="auto">{page.label}</span>
                {page.open ? <Icon name="check" className="size-4 shrink-0" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
};
