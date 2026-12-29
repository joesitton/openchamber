import React from 'react';
import { TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n, type I18nKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { ProjectMark } from './projectSwitcherState';
import { SWITCHER_BUTTON_CLASS, SWITCHER_CORNER_CLASS, SWITCHER_PRESSED_CLASS } from './switcherButton.styles';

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

export const MarkDot: React.FC<{ mark: ProjectMark; className?: string }> = ({ mark, className }) => (
  <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', MARK_CLASS[mark], className)} />
);

export const MarkName: React.FC<{ mark: ProjectMark }> = ({ mark }) => {
  const { t } = useI18n();
  return <span className="sr-only">{t(MARK_KEY[mark])}</span>;
};

export type SwitcherSide = 'top' | 'bottom' | 'right';

type SwitcherButtonProps = Omit<React.ComponentPropsWithRef<'button'>, 'children'> & {
  label: string;
  pressed?: boolean;
  mark?: ProjectMark;
  shortcut?: string;
  side: SwitcherSide;
  children: React.ReactNode;
};

export const SwitcherButton: React.FC<SwitcherButtonProps> = ({ label, pressed, mark, shortcut = '', side, children, className, ...button }) => {
  const { t } = useI18n();
  const name = mark ? `${label} · ${t(MARK_KEY[mark])}` : label;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" {...button} aria-label={name} aria-pressed={pressed} className={cn(SWITCHER_BUTTON_CLASS, pressed && SWITCHER_PRESSED_CLASS, className)}>
          {children}
          {mark ? <MarkDot mark={mark} className={SWITCHER_CORNER_CLASS} /> : null}
        </button>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={4}><TooltipLabelWithShortcut label={name} shortcut={shortcut} /></TooltipContent>
    </Tooltip>
  );
};
