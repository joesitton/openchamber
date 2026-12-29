import type { SessionSidebarRow } from '../sessionSidebarRowModel';
import { computeSessionTreeGuides } from './sessionTreeGeometry';
import { sessionTreeLevelOf } from './sessionTreeLevel';

export const drawTreeGuides = (rows: SessionSidebarRow[]): void => {
  computeSessionTreeGuides(rows.map(sessionTreeLevelOf)).forEach((treeGuides, index) => {
    const row = rows[index];
    if (treeGuides && row) rows[index] = Object.freeze({ ...row, treeGuides });
  });
};
