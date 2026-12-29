import type { ProjectMark } from './projectSwitcherState';

export const MARK_TEXT_CLASS = {
  needs: 'text-[var(--status-warning)] hover:text-[var(--status-warning)]',
  failed: 'text-[var(--status-error)] hover:text-[var(--status-error)]',
  running: 'text-[var(--status-info)] hover:text-[var(--status-info)]',
  unread: 'text-[var(--status-success)] hover:text-[var(--status-success)]',
} as const satisfies Record<ProjectMark, string>;

export const SWITCHER_BUTTON_CLASS = 'relative inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-interactive-hover/60 hover:text-foreground oc-control-focus outline-none';
export const SWITCHER_PRESSED_CLASS = 'oc-selected text-interactive-selection-foreground hover:text-interactive-selection-foreground';
export const SWITCHER_CORNER_CLASS = 'absolute inset-e-0.5 top-0.5 ring-2 ring-sidebar';
