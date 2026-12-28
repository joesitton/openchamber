import type { SessionSidebarRowModel } from './sessionSidebarRowModel';

const sliceRowModel = (model: SessionSidebarRowModel, start: number, end: number): SessionSidebarRowModel => {
  const rows = model.rows.slice(start, end);
  return {
    ...model,
    rows,
    sharedRowCount: 0,
    rowIndexByKey: new Map(rows.map((row, index) => [row.key, index])),
    stickyHeaders: model.stickyHeaders
      .filter(({ rowIndex }) => rowIndex >= start && rowIndex < end)
      .map((header) => ({ ...header, rowIndex: header.rowIndex - start })),
  };
};

/** The two lists the switcher draws: Chats and pins, which belong to no project, and the project panel. */
export const splitSidebarAreas = (model: SessionSidebarRowModel): { shared: SessionSidebarRowModel; panel: SessionSidebarRowModel } => ({
  shared: sliceRowModel(model, 0, model.sharedRowCount),
  panel: sliceRowModel(model, model.sharedRowCount, model.rows.length),
});
