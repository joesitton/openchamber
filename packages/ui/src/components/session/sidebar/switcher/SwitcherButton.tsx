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

export type SwitcherSide = 'top' | 'bottom' | 'right';

type SwitcherButtonProps = Omit<React.ComponentPropsWithRef<'button'>, 'children'> & {
  label: string;
  pressed?: boolean;
  mark?: ProjectMark;
  shortcut?: string;
  side: SwitcherSide;
  named?: boolean;
  children: React.ReactNode;
};

const ButtonName: React.FC<{ label: string; open: boolean }> = ({ label, open }) => (
  <span aria-hidden="true" className={cn('grid transition-[grid-template-columns] duration-200 ease-[var(--oc-ease-out)] motion-reduce:transition-none', open ? 'grid-cols-[1fr]' : 'grid-cols-[0fr]')}>
    <span className="min-w-0 overflow-hidden">
      <span dir="auto" className="block w-max max-w-40 truncate ps-[7px] pe-[3px] typography-ui-label font-medium">{label}</span>
    </span>
  </span>
);

export const SwitcherButton: React.FC<SwitcherButtonProps> = ({ label, pressed, mark, shortcut = '', side, named, children, className, ...button }) => {
  const { t } = useI18n();
  const name = mark ? `${label} · ${t(MARK_KEY[mark])}` : label;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" {...button} aria-label={name} aria-pressed={pressed} className={cn(SWITCHER_BUTTON_CLASS, pressed && SWITCHER_PRESSED_CLASS, className)}>
          {children}
          {named === undefined ? null : <ButtonName label={label} open={named} />}
          {mark ? <MarkDot mark={mark} className={SWITCHER_CORNER_CLASS} /> : null}
        </button>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={4}><TooltipLabelWithShortcut label={name} shortcut={shortcut} /></TooltipContent>
    </Tooltip>
  );
};
