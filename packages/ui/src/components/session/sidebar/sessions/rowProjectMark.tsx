import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { cn } from '@/lib/utils';
import { ProjectMarkById } from '../switcher/ProjectSwitcher';
import { RowMarkTooltip } from './RowMarkTooltip';

/** On in the list above the project panel, where a row shows its project as an icon before the title. */
export const LeadingProjectContext = React.createContext(false);

/** The row's text starts where the text of the rows in Chats does. */
const LEADING_PROJECT_PADDING = '26px';

/**
 * The project's icon before the title of a top-level row that names its project, with the padding that
 * makes room for it. A chat has no project and gets a chat icon. `null` where rows name the project
 * the usual way.
 */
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
