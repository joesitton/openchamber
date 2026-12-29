import { FILE_TREE_INDENT_PX } from '@/components/views/files/fileTreeRow';

export const SESSION_TREE_BASE_PADDING_PX = 6;

export const FULL_LEVEL_INDENT_CLASS = '[--oc-tree-indent:calc(1.25rem*var(--padding-scale,1))]';

export const sessionTreeRowPaddingLeft = (depth: number): string => (
  depth === 0 ? `${SESSION_TREE_BASE_PADDING_PX}px` : `calc(${SESSION_TREE_BASE_PADDING_PX}px + ${depth} * var(--oc-tree-indent, ${FILE_TREE_INDENT_PX}px))`
);

export const sessionDetailedRowPaddingLeft = (depth: number): string => `calc(${sessionTreeRowPaddingLeft(depth)} + 4px)`;

export const sessionTreeTextInset = (depth: number): string => `calc(${sessionTreeRowPaddingLeft(depth)} + 1.25rem * var(--padding-scale, 1))`;

export type SessionTreeGuide = { level: number; end: boolean };

export const computeSessionTreeGuides = (levels: readonly (number | null)[]): (readonly SessionTreeGuide[] | null)[] => {
  const result: (readonly SessionTreeGuide[] | null)[] = new Array(levels.length).fill(null);
  let siblingBelow: boolean[] = [];
  for (let index = levels.length - 1; index >= 0; index -= 1) {
    const level = levels[index];
    if (level === null || level === undefined) {
      siblingBelow = [];
      continue;
    }
    const guides: SessionTreeGuide[] = [];
    for (let line = 1; line < level; line += 1) {
      if (siblingBelow[line]) guides.push({ level: line, end: false });
    }
    if (level > 0) guides.push({ level, end: !siblingBelow[level] });
    if (guides.length > 0) result[index] = Object.freeze(guides);
    siblingBelow = siblingBelow.slice(0, level);
    siblingBelow[level] = true;
  }
  return result;
};
