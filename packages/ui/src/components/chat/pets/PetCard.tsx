import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { Button, ButtonFeedback } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { SessionCardState } from '@/lib/sessionCard/state';
import { cn } from '@/lib/utils';
import '@/styles/session-card.css';

export const PetCard: React.FC<{ look?: SessionCardState['look']; children: React.ReactNode }> = ({ look, children }) => (
  <div className="session-card session-peek oc-pet-card" data-card-look={look}>{children}</div>
);

const TITLE_CLASS = 'line-clamp-2 oc-ui-start-align typography-ui-label font-medium text-foreground [overflow-wrap:anywhere]';

export const PetCardTitle: React.FC<{ children: string; dir?: 'auto' | 'ltr'; className?: string; onClick?: React.MouseEventHandler }> = ({ children, dir = 'auto', className, onClick }) => (onClick ? (
  <button type="button" dir={dir} onClick={onClick} className={cn(TITLE_CLASS, 'max-w-full cursor-pointer self-start rounded-sm text-start outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]', className)}>{children}</button>
) : <h3 dir={dir} className={cn(TITLE_CLASS, className)}>{children}</h3>);

export const PetCardStop: React.FC<{ label: string; stopping: boolean; onStop: () => void }> = ({ label, stopping, onStop }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button type="button" variant="ghost" size="icon" aria-label={label} aria-busy={stopping} disabled={stopping} onClick={onStop} className="-me-1.5 size-6 shrink-0 rounded-full bg-foreground/[0.08] text-foreground hover:text-[var(--status-error)]">
        <ButtonFeedback state={stopping ? 'pending' : null}><Icon name="stop" className="size-3" /></ButtonFeedback>
      </Button>
    </TooltipTrigger>
    <TooltipContent side="top" sideOffset={6}>{label}</TooltipContent>
  </Tooltip>
);
