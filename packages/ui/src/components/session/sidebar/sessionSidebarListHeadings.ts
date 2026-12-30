import { SECTION_HEADER_ESTIMATE, type SessionSidebarRow, type SessionSidebarStickyHeader } from './sessionSidebarRowModel';

export const createListHeadings = ({ rows, stickyHeaders, push }: {
  rows: readonly SessionSidebarRow[];
  stickyHeaders: SessionSidebarStickyHeader[];
  push: (row: SessionSidebarRow) => void;
}) => {
  const stick = (id: string): void => {
    stickyHeaders.push(Object.freeze({ rowIndex: rows.length, kind: 'list', id }));
  };
  return {
    appendSessionsHeading: (containerKey: string, projectId: string | null): void => {
      stick('sessions');
      push({ kind: 'sessions-heading', key: `${containerKey}:sessions-heading`, estimateSize: SECTION_HEADER_ESTIMATE, projectId });
    },
    appendFoldersHeading: (containerKey: string, projectDirectory: string): void => {
      stick('folders');
      push({ kind: 'folders-heading', key: `${containerKey}:folders-heading`, estimateSize: SECTION_HEADER_ESTIMATE, projectDirectory });
    },
  };
};
