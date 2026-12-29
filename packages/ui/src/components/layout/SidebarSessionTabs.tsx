import React from 'react';
import { useSidebarTabsHostStore } from '@/lib/sessionTabsPlace';
import { SessionTabsStrip } from './SessionTabsStrip';

type SidebarSessionTabsProps = Pick<React.ComponentProps<typeof SessionTabsStrip>, 'renderMenu' | 'menuReturnsFocus' | 'onMenuOpenChangeComplete'> & {
  openTitle: string;
};

export const SidebarSessionTabs: React.FC<SidebarSessionTabsProps> = ({ openTitle, ...tabProps }) => {
  const host = useSidebarTabsHostStore((state) => state.host);
  return (
    <SessionTabsStrip {...tabProps} sidebar={{ host }}>
      <span dir="auto" className="block max-w-full oc-ui-start-align text-[0.8125rem] font-medium leading-4 text-foreground">{openTitle}</span>
    </SessionTabsStrip>
  );
};
