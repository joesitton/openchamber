import React from 'react';
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '@/components/icon/Icon';
import { GuestIcon } from '@/components/layout/GuestRailIcon';
import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { Switch } from '@/components/ui/switch';
import { useI18n } from '@/lib/i18n';
import { updateDesktopSettings } from '@/lib/persistence';
import { SIDEBAR_SESSION_BATCH_DEFAULT, SIDEBAR_SESSION_BATCH_MAX, SIDEBAR_SESSION_BATCH_MIN } from '@/lib/sidebarSections';
import { cn } from '@/lib/utils';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import type { SidebarPage } from '../pages/useSidebarPages';
import { keepRowInList, ROW_DRAG_AUTO_SCROLL, ROW_SORT_TRANSITION, useRowDragSensors } from '../rowDrag';
import { deleteSidebarPinList, saveSidebarPageOrder, setSidebarPageAtTop } from './sectionActions';

const LIST_MODIFIERS = [keepRowInList];

export const SortableList: React.FC<{ ids: readonly string[]; onReorder: (from: number, to: number) => void; children: React.ReactNode }> = ({ ids, onReorder, children }) => {
  const sensors = useRowDragSensors();
  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from >= 0 && to >= 0) onReorder(from, to);
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={LIST_MODIFIERS} autoScroll={ROW_DRAG_AUTO_SCROLL} onDragEnd={onDragEnd}>
      <SortableContext items={[...ids]} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-0.5">{children}</div>
      </SortableContext>
    </DndContext>
  );
};

export const SortableRow: React.FC<{ id: string; className?: string; children: React.ReactNode }> = ({ id, className, children }) => {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, transition: ROW_SORT_TRANSITION });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('cursor-grab touch-pan-y select-none rounded-md active:cursor-grabbing', className, isDragging && 'oc-tile relative z-10 cursor-grabbing')}
      {...listeners}
    >
      {children}
    </div>
  );
};

const PagePlace: React.FC<{ id: string; name: string; restLabel: string }> = ({ id, name, restLabel }) => {
  const { t } = useI18n();
  const atTop = useSessionDisplayStore((state) => state.topPages.includes(id));
  const choice = (top: boolean, label: string) => (
    <button
      type="button"
      aria-pressed={atTop === top}
      onClick={() => { if (atTop !== top) setSidebarPageAtTop(id, top); }}
      className={cn(
        'inline-flex h-5 items-center rounded px-1.5 typography-micro oc-control-focus outline-none',
        atTop === top ? 'oc-tile-inset text-foreground' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      {label}
    </button>
  );
  return (
    <span role="group" aria-label={t('sessions.sidebar.pages.placeAria', { name })} className="oc-tile inline-flex shrink-0 rounded">
      {choice(true, t('sessions.sidebar.pages.top'))}
      {choice(false, restLabel)}
    </span>
  );
};

export const ShownRow: React.FC<{ icon: React.ReactNode; label: string; shown: boolean; onChange: (shown: boolean) => void; extra?: React.ReactNode }> = ({ icon, label, shown, onChange, extra }) => {
  const { t } = useI18n();
  return (
    <div className="flex min-h-7 items-center gap-1.5 py-0.5 ps-2 pe-1">
      <span className="inline-flex size-3.5 shrink-0 items-center justify-center text-muted-foreground">{icon}</span>
      <span className={cn('min-w-0 flex-1 truncate typography-ui-label', shown ? 'text-foreground' : 'text-muted-foreground')} dir="auto">{label}</span>
      {extra}
      <Switch size="sm" checked={shown} onCheckedChange={onChange} aria-label={t('sessions.sidebar.sections.show', { name: label })} />
    </div>
  );
};

export const PageRows: React.FC<{ pages: readonly SidebarPage[]; restLabel: string; isShown: (id: string) => boolean; setShown: (id: string, shown: boolean) => void }> = ({ pages, restLabel, isShown, setShown }) => {
  const ids = pages.map((page) => page.id);
  return (
    <SortableList ids={ids} onReorder={(from, to) => saveSidebarPageOrder(arrayMove(ids, from, to))}>
      {pages.map((page) => (
        <SortableRow key={page.id} id={page.id}>
          <ShownRow
            icon={<GuestIcon icon={page.icon} iconSrc={page.iconSrc ?? undefined} className="size-3.5" />}
            label={page.label}
            shown={isShown(page.id)}
            onChange={(shown) => setShown(page.id, shown)}
            extra={<PagePlace id={page.id} name={page.label} restLabel={restLabel} />}
          />
        </SortableRow>
      ))}
    </SortableList>
  );
};

export const PinListRows: React.FC = () => {
  const { t } = useI18n();
  const pinLists = useSessionDisplayStore((state) => state.pinLists);
  if (pinLists.length === 0) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <span className="typography-micro text-muted-foreground">{t('sessions.sidebar.sections.pinLists')}</span>
      {pinLists.map((list) => (
        <div key={list.id} className="flex items-center gap-2 rounded-md px-1 py-1">
          <Icon name="pushpin" className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate typography-ui-label" dir="auto">{list.name}</span>
          <Button variant="ghost" size="icon" className="size-6" aria-label={t('sessions.sidebar.sections.deletePinList', { name: list.name })} onClick={() => deleteSidebarPinList(list.id)}>
            <Icon name="delete-bin" className="size-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );
};

export const FlatListRow: React.FC = () => {
  const { t } = useI18n();
  const flat = useSessionDisplayStore((state) => state.flatList);
  const hintId = React.useId();
  const label = t('sessions.sidebar.sections.flatList');
  return (
    <div className="flex items-center gap-2 ps-2 pe-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="typography-ui-label text-foreground">{label}</span>
        <span id={hintId} className="typography-micro text-muted-foreground">{t('sessions.sidebar.sections.flatListHint')}</span>
      </div>
      <Switch
        size="sm"
        checked={flat}
        aria-label={label}
        aria-describedby={hintId}
        onCheckedChange={(next) => {
          useSessionDisplayStore.getState().setFlatList(next);
          void updateDesktopSettings({ sidebarFlatList: next });
        }}
      />
    </div>
  );
};

const BatchSizeRow: React.FC<{ label: string; name?: string; size: number; onChange: (size: number) => void }> = ({ label, name = label, size, onChange }) => (
  <div className="flex min-h-8 items-center gap-2 ps-2 pe-1">
    <span className="min-w-0 flex-1 truncate typography-ui-label text-foreground">{label}</span>
    <NumberInput
      aria-label={name}
      value={size}
      min={SIDEBAR_SESSION_BATCH_MIN}
      max={SIDEBAR_SESSION_BATCH_MAX}
      containerClassName="h-7 w-24"
      deferExternalValueWhileFocused
      onValueChange={onChange}
    />
  </div>
);

const saveBatchSize = (size: number): void => {
  useSessionDisplayStore.getState().setSessionBatchSize(size);
  void updateDesktopSettings({ sidebarSessionBatchSize: useSessionDisplayStore.getState().sessionBatchSize ?? size });
};

const saveProjectBatchSize = (size: number): void => {
  useSessionDisplayStore.getState().setProjectSessionBatchSize(size);
  void updateDesktopSettings({ sidebarProjectSessionBatchSize: useSessionDisplayStore.getState().projectSessionBatchSize ?? size });
};

export const SessionBatchSizeRow: React.FC = () => {
  const { t } = useI18n();
  const size = useSessionDisplayStore((state) => state.sessionBatchSize) ?? SIDEBAR_SESSION_BATCH_DEFAULT;
  return <BatchSizeRow label={t('sessions.sidebar.sections.batchSize')} size={size} onChange={saveBatchSize} />;
};

export const SwitcherBatchSizeRows: React.FC = () => {
  const { t } = useI18n();
  const size = useSessionDisplayStore((state) => state.sessionBatchSize) ?? SIDEBAR_SESSION_BATCH_DEFAULT;
  const chosenProjectSize = useSessionDisplayStore((state) => state.projectSessionBatchSize);
  const heading = t('sessions.sidebar.sections.batchSize');
  const all = t('sessions.sidebar.header.projectDisplay.all');
  const project = t('sessions.sidebar.panel.selectedProject');
  return (
    <>
      <BatchSizeRow label={all} name={`${heading}: ${all}`} size={size} onChange={(next) => {
        if (chosenProjectSize === null) saveProjectBatchSize(size);
        saveBatchSize(next);
      }} />
      <BatchSizeRow label={project} name={`${heading}: ${project}`} size={chosenProjectSize ?? size} onChange={saveProjectBatchSize} />
    </>
  );
};
