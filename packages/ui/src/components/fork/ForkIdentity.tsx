import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { SETTINGS_BRAND_TITLE_CLASS } from '@/components/sections/shared/SettingsSection';
import { useOpenCodeVersion } from '@/hooks/useForkAbout';
import type { ForkBuild } from '@/lib/fork/forkBuild';
import { useForkText } from '@/lib/fork/forkText';
import { formatForkDate } from '@/lib/fork/formatForkDate';
import { cn } from '@/lib/utils';
import { FORK_LINK_CLASS } from './forkLink.styles';

export const ForkLink: React.FC<{ href: string; className?: string; children: React.ReactNode }> = ({ href, className, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className={cn(FORK_LINK_CLASS, className)}
  >
    {children}
  </a>
);

export const ForkName: React.FC<{ build: ForkBuild }> = ({ build }) => {
  const text = useForkText();
  return (
    <div>
      <h2 className={SETTINGS_BRAND_TITLE_CLASS}>OpenChamber</h2>
      <ForkLink href={`https://github.com/${build.repository}`}>{text('byline', { owner: build.owner })}</ForkLink>
    </div>
  );
};

export const OriginalProjectLink: React.FC<{ build: ForkBuild }> = ({ build }) => {
  const text = useForkText();
  return (
    <ForkLink href={`https://github.com/${build.upstreamRepository}`}>
      <Icon name="github-fill" className="size-4" />
      <span>{text('original')}</span>
    </ForkLink>
  );
};

export const ForkFacts: React.FC<{ build: ForkBuild; showMerged?: boolean }> = ({ build, showMerged = false }) => {
  const text = useForkText();
  const openCodeVersion = useOpenCodeVersion();
  const commit = build.commit?.slice(0, 7);
  return (
    <>
      {commit && <p>{build.builtAt ? text('build', { commit, date: formatForkDate(build.builtAt) }) : text('localBuild', { commit })}</p>}
      <p>{text('basedOn', { version: build.upstreamVersion })}</p>
      {showMerged && build.syncedAt && <p>{text('merged', { date: formatForkDate(build.syncedAt) })}</p>}
      {openCodeVersion && <p>OpenCode {openCodeVersion}</p>}
    </>
  );
};
