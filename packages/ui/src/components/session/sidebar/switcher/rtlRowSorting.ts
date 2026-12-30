import type { ClientRect } from '@dnd-kit/core';
import { horizontalListSortingStrategy, type SortingStrategy } from '@dnd-kit/sortable';

const mirrored = (rect: ClientRect): ClientRect => ({ ...rect, left: -rect.right, right: -rect.left });

export const rtlRowSortingStrategy: SortingStrategy = (args) => {
  const moved = horizontalListSortingStrategy({
    ...args,
    activeNodeRect: args.activeNodeRect && mirrored(args.activeNodeRect),
    rects: args.rects.map((rect) => rect && mirrored(rect)),
  });
  return moved && { ...moved, x: -moved.x };
};
