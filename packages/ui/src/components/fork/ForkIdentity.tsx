import React from 'react';
import { SETTINGS_BRAND_TITLE_CLASS } from '@/components/sections/shared/SettingsSection';
import type { ForkBuild } from '@/lib/fork/forkBuild';
import { useForkText } from '@/lib/fork/forkText';
import { cn } from '@/lib/utils';

export const ForkLink: React.FC<{ href: string; className?: string; children: React.ReactNode }> = ({ href, className, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className={cn('inline-flex items-center gap-1.5 typography-meta text-muted-foreground transition-colors hover:text-foreground', className)}
  >
    {children}
  </a>
);

export const ForkName: React.FC<{ build: ForkBuild; large?: boolean }> = ({ build, large = false }) => {
  const text = useForkText();
  return (
    <div>
      <h2 className={large ? 'text-xl leading-tight font-semibold tracking-tight text-foreground' : SETTINGS_BRAND_TITLE_CLASS}>OpenChamber</h2>
      <ForkLink href={`https://github.com/${build.repository}`}>{text('byline', { owner: build.owner })}</ForkLink>
    </div>
  );
};
