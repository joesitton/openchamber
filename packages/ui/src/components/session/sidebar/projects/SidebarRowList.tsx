import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { cn } from '@/lib/utils';
import { ROW_LIST_DROP_TYPE, type RowListDropData } from '../folders/sessionFolderCollision';
import { SessionSidebarRows, type SessionSidebarHeldRow } from '../SessionSidebarRows';
import { resolveSessionSidebarStickyHeader, type SessionSidebarRow, type SessionSidebarRowModel } from '../sessionSidebarRowModel';
import { CrossfadeZoneHeaders } from './CrossfadeZoneHeaders';
import { getPinnedZoneHeaderHeight } from './pinnedZoneHeader';

export type SidebarRowListHandle = {
  scrollRef: React.RefObject<HTMLElement | null>;
  heldRowRef: React.RefObject<SessionSidebarHeldRow | null>;
};

type Props = {
  handle: SidebarRowListHandle;
  model: SessionSidebarRowModel;
  renderRow: (row: SessionSidebarRow) => React.ReactNode;
  focusedRowKey: string | null;
  editingRowKey: string | null;
  openSidebarMenuKey: string | null;
  blockDragging: boolean;
  /** A session is dragged by pointer, so the list takes part in finding the drop target (`sessionFolderCollision`). */
  sessionDragging: boolean;
  mobileVariant: boolean;
  projectDivider: boolean;
  keepsTop: boolean;
  /** Takes the height of its rows, up to the space there is, instead of all of it. */
  fitsRows?: boolean;
};

/** One scrolling list of sidebar rows with its sticky headers. */
export function SidebarRowList({ handle, model, renderRow, focusedRowKey, editingRowKey, openSidebarMenuKey, blockDragging, sessionDragging, mobileVariant, projectDivider, keepsTop, fitsRows = false }: Props): React.ReactNode {
  const { scrollRef, heldRowRef } = handle;
  const [stickyIdentity, setStickyIdentity] = React.useState<string | null>(null);
  const [scrollElement, setScrollElement] = React.useState<HTMLElement | null>(null);
  // dnd-kit scrolls what holds the target and not the target itself, so the target is the rows inside the scroller.
  const { setNodeRef: setDropList } = useDroppable({
    id: React.useId(), disabled: !sessionDragging, data: { type: ROW_LIST_DROP_TYPE, scroller: () => scrollRef.current } satisfies RowListDropData,
  });
  const setScrollContainer = React.useCallback((element: HTMLElement | null) => {
    scrollRef.current = element;
    setScrollElement(element);
  }, [scrollRef]);

  const stickyDescriptorIndex = React.useMemo(() => model.stickyHeaders.findIndex(
    (descriptor) => `${descriptor.kind}:${descriptor.id}` === stickyIdentity,
  ), [model.stickyHeaders, stickyIdentity]);

  const pinnedRowIndexes = React.useMemo(() => {
    const indexes = new Set<number>();
    if (focusedRowKey) {
      const focusedIndex = model.rowIndexByKey.get(focusedRowKey);
      if (focusedIndex !== undefined) indexes.add(focusedIndex);
    }
    for (let index = 0; index < model.rows.length; index += 1) {
      const row = model.rows[index];
      if (row?.kind !== 'session') continue;
      if (editingRowKey === row.key
        || openSidebarMenuKey === `session-menu:${row.key}`
        || openSidebarMenuKey === `session-context:${row.key}`) indexes.add(index);
    }
    if (stickyDescriptorIndex >= 0) {
      const first = Math.max(0, stickyDescriptorIndex - 1);
      const last = Math.min(model.stickyHeaders.length - 1, stickyDescriptorIndex + 1);
      for (let index = first; index <= last; index += 1) {
        const descriptor = model.stickyHeaders[index];
        if (descriptor) indexes.add(descriptor.rowIndex);
      }
    }
    return indexes;
  }, [editingRowKey, focusedRowKey, model.rowIndexByKey, model.rows, model.stickyHeaders, openSidebarMenuKey, stickyDescriptorIndex]);

  const handleFirstVisibleIndexChange = React.useCallback((index: number) => {
    const descriptor = resolveSessionSidebarStickyHeader(model.stickyHeaders, index);
    const nextIdentity = descriptor ? `${descriptor.kind}:${descriptor.id}` : null;
    setStickyIdentity((current) => current === nextIdentity ? current : nextIdentity);
  }, [model.stickyHeaders]);

  const zoneLayoutKey = React.useMemo(() => model.stickyHeaders
    .map(({ kind, id, rowIndex }) => `${kind}:${id}:${rowIndex}`)
    .join('\u0001'), [model.stickyHeaders]);

  return (
    <CrossfadeZoneHeaders suspended={blockDragging} layoutKey={zoneLayoutKey} scrollRef={scrollRef}>
      <ScrollableOverlay
        ref={setScrollContainer} useScrollShadow hideTopScrollShadow scrollShadowSize={40}
        scrollShadowSurface={mobileVariant ? 'var(--background)' : 'var(--sidebar)'}
        outerClassName={cn('min-h-0', !fitsRows && 'flex-1')} className="oc-sidebar-scroller pb-1 ps-2.5 pe-2 [overflow-anchor:none]"
      >
        <div ref={setDropList}>
          <SessionSidebarRows model={model} scrollElement={scrollElement} pinnedRowIndexes={pinnedRowIndexes} renderRow={renderRow} onFirstVisibleIndexChange={handleFirstVisibleIndexChange} getStickyHeaderHeight={getPinnedZoneHeaderHeight} heldRowRef={heldRowRef} keepsTop={keepsTop} projectDivider={projectDivider} />
        </div>
      </ScrollableOverlay>
    </CrossfadeZoneHeaders>
  );
}
