import type React from 'react';
import { forkBuild } from '@/lib/fork/forkBuild';

type AboutDialogComponent = React.ComponentType<{ open: boolean; onOpenChange: (open: boolean) => void }>;

export const loadAboutDialog = (): Promise<AboutDialogComponent> => (forkBuild
  ? import('./ForkAboutDialog').then((module) => module.ForkAboutDialog)
  : import('@/components/ui/AboutDialog').then((module) => module.AboutDialog));
