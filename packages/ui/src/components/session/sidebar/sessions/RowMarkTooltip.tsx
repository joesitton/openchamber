import React from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { RowMarkLabels } from './rowMarkLabels';

export const RowMarkTooltip: React.FC<{ label: string; children: React.ReactElement }> = ({ label, children }) => {
  const labels = React.useContext(RowMarkLabels);
  if (labels === 'silent') return children;
  if (labels === 'text') return <span className="inline-flex min-w-0 items-center gap-1.5">{children}<span className="min-w-0 truncate">{label}</span></span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>{label}</TooltipContent>
    </Tooltip>
  );
};
