import { closestCenter, pointerWithin, rectIntersection, type CollisionDetection } from '@dnd-kit/core';

/** The type a scrolling row list registers itself with while a session is dragged by pointer. */
export const ROW_LIST_DROP_TYPE = 'row-list';
export type RowListDropData = { type: typeof ROW_LIST_DROP_TYPE; scroller: () => HTMLElement | null };

export const sessionFolderCollision: CollisionDetection = (args) => {
  const active = args.active.data.current;
  if (active?.type !== 'session') {
    const sortGroup = active?.sortGroup;
    return closestCenter(sortGroup === undefined ? args : {
      ...args,
      droppableContainers: args.droppableContainers.filter((container) => container.data.current?.sortGroup === sortGroup),
    });
  }
  const folders = args.droppableContainers.filter((container) => container.data.current?.type === 'folder');
  if (!args.pointerCoordinates) return rectIntersection({ ...args, droppableContainers: folders });
  const lists = args.droppableContainers.filter((container) => container.data.current?.type === ROW_LIST_DROP_TYPE);
  if (lists.length === 0) return pointerWithin({ ...args, droppableContainers: folders });
  // A list keeps rows past its edges, so a folder counts only while the pointer is on the list that holds it.
  const { y } = args.pointerCoordinates;
  const [nearest] = lists.flatMap((list) => {
    // SAFETY: SidebarRowList is the only one to register this type, with its scroller.
    const rect = (list.data.current as RowListDropData).scroller()?.getBoundingClientRect();
    return rect ? [{ list, distance: Math.max(rect.top - y, y - rect.bottom, 0) }] : [];
  }).sort((left, right) => left.distance - right.distance);
  if (!nearest) return [];
  const { list, distance } = nearest;
  // Past a list's edge its rows are out of sight, but the list stays the target and keeps scrolling.
  if (distance > 0) return [{ id: list.id }];
  const folder = pointerWithin({ ...args, droppableContainers: folders.filter(({ node }) => list.node.current?.contains(node.current)) });
  // Off a folder the list itself is the target, which nothing is dropped on, so holding a row at its edge scrolls it.
  return folder.length > 0 ? folder : [{ id: list.id }];
};
