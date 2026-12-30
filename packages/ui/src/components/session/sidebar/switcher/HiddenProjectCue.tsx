import React from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { MARK_KEY, type ProjectMark } from './projectSwitcherState';
import { MarkDot } from './SwitcherButton';

type Cue = { projectId: string; label: string; mark: ProjectMark };

export const HiddenProjectCue: React.FC<{ cue: Cue | null; edge: 'start' | 'end'; onShow: (projectId: string) => void }> = ({ cue, edge, onShow }) => {
  const { t } = useI18n();
  const [lastCue, setLastCue] = React.useState(cue);
  if (cue && (cue.projectId !== lastCue?.projectId || cue.label !== lastCue.label || cue.mark !== lastCue.mark)) setLastCue(cue);
  const drawn = cue ?? lastCue;
  if (!drawn) return null;
  const name = `${drawn.label} · ${t(MARK_KEY[drawn.mark])}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-switcher-cue={edge}
          aria-label={name}
          aria-hidden={cue ? undefined : true}
          tabIndex={cue ? 0 : -1}
          onClick={() => onShow(drawn.projectId)}
          className={cn(
            'absolute inset-y-0 z-10 flex w-5 items-center rounded-md oc-control-focus outline-none transition-[opacity,scale] duration-150 ease-[var(--oc-ease-out)] motion-reduce:transition-none',
            edge === 'start' ? 'inset-s-0 justify-start' : 'inset-e-0 justify-end',
            cue ? 'opacity-100' : 'pointer-events-none scale-80 opacity-0',
          )}
        >
          <MarkDot mark={drawn.mark} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4}>{name}</TooltipContent>
    </Tooltip>
  );
};
