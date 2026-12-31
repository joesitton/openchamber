import React from 'react';
import { SidebarHeader } from './SidebarHeader';
import { SidebarTopPages } from './SidebarTopPages';

export function SidebarTop(props: React.ComponentProps<typeof SidebarHeader>): React.ReactNode {
  return (
    <>
      <SidebarTopPages enabled={props.showPagesSection} ofSwitcherProject={props.projectSwitcher === true} />
      <SidebarHeader {...props} />
    </>
  );
}
