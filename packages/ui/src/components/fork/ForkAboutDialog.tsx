import React from 'react';
import { AboutLogo } from '@/components/ui/AboutLogo';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { forkBuild } from '@/lib/fork/forkBuild';
import { ForkFacts, ForkName, OriginalProjectLink } from './ForkIdentity';

type ForkAboutDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const ForkAboutDialog: React.FC<ForkAboutDialogProps> = ({ open, onOpenChange }) => forkBuild && (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-xs p-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <AboutLogo />
        <ForkName build={forkBuild} />
        <div className="space-y-0.5 typography-meta text-muted-foreground">
          <ForkFacts build={forkBuild} />
        </div>
        <OriginalProjectLink build={forkBuild} />
      </div>
    </DialogContent>
  </Dialog>
);
