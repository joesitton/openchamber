import React from 'react';
import { cn } from '@/lib/utils';

const viewProps = (shared: boolean, shown: boolean): { className: string; style?: React.CSSProperties } => (
  shared
    ? { className: cn('absolute inset-0 flex flex-col', !shown && 'invisible'), style: shown ? undefined : { contentVisibility: 'hidden' } }
    : { className: 'contents' }
);

export const SidebarViews: React.FC<{ files: React.ReactNode; showsFiles: boolean; children: React.ReactNode }> = ({ files, showsFiles, children }) => (
  <div className={files ? 'relative min-h-0 flex-1' : 'contents'}>
    <div {...viewProps(Boolean(files), !showsFiles)}>{children}</div>
    {files ? <div {...viewProps(true, showsFiles)}>{files}</div> : null}
  </div>
);
