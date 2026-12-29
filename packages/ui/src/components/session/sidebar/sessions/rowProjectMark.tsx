import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { cn } from '@/lib/utils';
import { ProjectMarkById } from '../switcher/ProjectSwitcher';
import { RowMarkTooltip } from './RowMarkTooltip';
import { sessionDetailedRowPaddingLeft, sessionTreeRowPaddingLeft, sessionTreeTextInset } from './sessionTreeGeometry';

export const RowStartContext = React.createContext<'slot' | 'title' | 'project'>('slot');

export const useRowIndent = (depth: number) => {
  const togglesAfterTitle = React.useContext(RowStartContext) !== 'slot';
  return { togglesAfterTitle, detailedPaddingInlineStart: togglesAfterTitle ? sessionTreeRowPaddingLeft(depth) : sessionDetailedRowPaddingLeft(depth) };
};

export const useLeadingProject = ({ applies, detailed, projectId, label }: {
  applies: boolean;
  detailed: boolean;
  projectId: string | null | undefined;
  label: string | null;
}): { mark: React.ReactNode; paddingInlineStart: string } | null => {
  const listed = React.useContext(RowStartContext) === 'project';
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
    paddingInlineStart: sessionTreeTextInset(0),
  };
};
