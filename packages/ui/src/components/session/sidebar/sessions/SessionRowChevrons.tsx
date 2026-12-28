import React from 'react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { FileTreeChevron } from '@/components/views/files/FileTreeRowParts';
import { LeadAvatarIcon } from '@/components/session/LeadAvatarIcon';
import type { SessionLeadAvatar } from '@/lib/sessionLead';
import { stopDoubleClick } from './rowBoxClick';

type SessionRowChevronProps = {
  expanded: boolean;
  onToggle: () => void;
};

export function SessionTreeChevron({ expanded, onToggle, label }: SessionRowChevronProps & { label?: string }): React.ReactNode {
  const { t } = useI18n();
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={(event) => {
        event.stopPropagation();
        event.currentTarget.blur();
        onToggle();
      }}
      onDoubleClick={stopDoubleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          onToggle();
        }
      }}
      className="inline-flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground oc-control-focus outline-none"
      aria-label={label ?? (expanded
        ? t('sessions.sidebar.session.subsessions.collapse')
        : t('sessions.sidebar.session.subsessions.expand'))}
      aria-expanded={expanded}
    >
      <FileTreeChevron expanded={expanded} />
    </span>
  );
}

/** A title with its toggle right after it. The room at the end keeps the toggle clear of the row's hover actions. */
export function TitleWithToggle({ titleClassName, title, toggle }: { titleClassName: string; title: React.ReactNode; toggle: React.ReactNode }): React.ReactNode {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1 pe-[calc(var(--oc-actions-reserve,0px)*var(--padding-scale,1))]">
      <span dir="auto" className={cn('oc-ui-start-align min-w-0 truncate typography-ui-label', titleClassName)}>{title}</span>
      {toggle}
    </span>
  );
}

export function SessionLeadToggle({ expanded, onToggle }: SessionRowChevronProps): React.ReactNode {
  const { t } = useI18n();
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={(event) => {
        event.stopPropagation();
        event.currentTarget.blur();
        onToggle();
      }}
      onDoubleClick={stopDoubleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          onToggle();
        }
      }}
      className="oc-row-lead-toggle absolute inset-0 inline-flex items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:text-foreground oc-control-focus outline-none"
      aria-label={expanded
        ? t('sessions.sidebar.session.subsessions.collapse')
        : t('sessions.sidebar.session.subsessions.expand')}
      aria-expanded={expanded}
    >
      <FileTreeChevron expanded={expanded} />
    </span>
  );
}

export function SessionLeadFace({ sessionId, avatar }: { sessionId: string; avatar: SessionLeadAvatar }): React.ReactNode {
  const { t } = useI18n();
  return <LeadAvatarIcon sessionId={sessionId} avatar={avatar} className="size-3 flex-shrink-0" role="img" aria-label={t('sessions.sidebar.session.leadMark')} aria-hidden={false} />;
}

export function RowMarkBox({ children }: { children: React.ReactNode }): React.ReactNode {
  return <span className="inline-flex size-3.5 flex-shrink-0 items-center justify-center">{children}</span>;
}

export function SessionRowSlot({ mark, chevron, alwaysShowActions }: { mark: React.ReactNode | null; chevron: React.ReactNode | null; alwaysShowActions: boolean }): React.ReactNode {
  if (!mark) return chevron ?? <span aria-hidden className="size-3.5 flex-shrink-0" />;
  if (!chevron) return mark;
  return (
    <span className="relative inline-flex size-3.5 flex-shrink-0 items-center justify-center">
      <span className={cn('inline-flex items-center justify-center', !alwaysShowActions && 'group-hover:opacity-0 group-has-[:focus-visible]:opacity-0')}>{mark}</span>
      <span className={cn('absolute inset-0 inline-flex items-center justify-center opacity-0', !alwaysShowActions && 'group-hover:opacity-100 group-has-[:focus-visible]:opacity-100')}>{chevron}</span>
    </span>
  );
}
