import React from 'react';
import { CrossfadeZoneHeader } from './CrossfadeZoneHeaders';

export const StickyListHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <CrossfadeZoneHeader className="sticky top-0 z-20 bg-sidebar" data-sidebar-sticky-header="true">{children}</CrossfadeZoneHeader>
);
