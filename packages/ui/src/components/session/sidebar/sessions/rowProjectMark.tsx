import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { cn } from '@/lib/utils';
import { ProjectMarkById } from '../switcher/ProjectSwitcher';
import { RowMarkTooltip } from './RowMarkTooltip';

export const LeadingProjectContext = React.createContext(false);

const LEADING_PROJECT_PADDING = '26px';

export const useLeadingProject = ({ applies, detailed, projectId, label }: {
  applies: boolean;
  detailed: boolean;
  projectId: string | null | undefined;
  label: string | null;
}): { mark: React.ReactNode; paddingInlineStart: string } | null => {
  const listed = React.useContext(LeadingProjectContext);
  if (!listed || !applies) return null;
  const glyph = (
    <span className="inline-flex size-[18px] items-center justify-center" {...(label ? { role: 'img', 'aria-label': label } : {})}>
      {projectId ? <ProjectMarkById projectId={projectId} /> : <Icon name="chat-1" className="size-4 text-muted-foreground" />}
    </span>
  );
  return {
    mark: (
      <span className={cn('absolute inset-s-1 inline-flex items-center', detailed ? 'top-1.5 h-5' : 'inset-y-0')}>
        {label ? <RowMarkTooltip label={label}>{glyph}</RowMarkTooltip> : glyph}
      </span>
    ),
    paddingInlineStart: LEADING_PROJECT_PADDING,
  };
};
