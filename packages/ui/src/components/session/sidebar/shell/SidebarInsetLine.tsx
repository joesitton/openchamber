import React from 'react';
import { cn } from '@/lib/utils';

export const SidebarInsetLine: React.FC<{ className?: string }> = ({ className }) => (
  <div aria-hidden="true" className={cn('h-px shrink-0 bg-border', className)} />
);
