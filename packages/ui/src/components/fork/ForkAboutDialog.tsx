import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { AboutLogo } from '@/components/ui/AboutLogo';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useOpenCodeVersion } from '@/hooks/useForkAbout';
import { forkBuild, type ForkBuild } from '@/lib/fork/forkBuild';
import { useForkText } from '@/lib/fork/forkText';
import { formatForkDate } from '@/lib/fork/formatForkDate';
import { ForkLink, ForkName } from './ForkIdentity';

type ForkAboutDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const Contents: React.FC<{ build: ForkBuild }> = ({ build }) => {
  const text = useForkText();
  const openCodeVersion = useOpenCodeVersion();
  const commit = build.commit?.slice(0, 7);
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <AboutLogo />
      <ForkName build={build} />
      <div className="space-y-0.5 typography-meta text-muted-foreground">
        {commit && <p>{build.builtAt ? text('build', { commit, date: formatForkDate(build.builtAt) }) : text('localBuild', { commit })}</p>}
        <p>{text('basedOn', { version: build.upstreamVersion })}</p>
        {openCodeVersion && <p>OpenCode {openCodeVersion}</p>}
      </div>
      <ForkLink href={`https://github.com/${build.upstreamRepository}`}>
        <Icon name="github-fill" className="size-4" />
        <span>{text('original')}</span>
      </ForkLink>
    </div>
  );
};

export const ForkAboutDialog: React.FC<ForkAboutDialogProps> = ({ open, onOpenChange }) => forkBuild && (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-xs p-6">
      <Contents build={forkBuild} />
    </DialogContent>
  </Dialog>
);
