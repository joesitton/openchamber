import React from 'react';

import { useForegroundShellStopping } from '@/components/chat/message/parts/foregroundShellStop';
import { renderTerminalOutput } from '@/components/chat/message/parts/toolOutput';
import { ToolScrollableSection } from '@/components/chat/message/parts/toolRow/ToolScrollableSection';
import { useShellOutput } from '@/components/chat/message/parts/useShellOutput';
import { ShellElapsed } from '@/components/chat/ShellElapsed';
import { Icon } from '@/components/icon/Icon';
import { SessionActivityIndicator } from '@/components/session/SessionActivityIndicator';
import { SessionCardPlanLine } from '@/components/session-card/SessionCard';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { PetCard, PetCardStop, PetCardTitle } from './PetCard';
import { RESULT_KEYS, resultOf, type Laptop } from './useLaptops';

type Props = { laptop: Laptop; fromSubagent: boolean; stopping: boolean; onStop: () => void; withOutput: boolean };

export const LaptopDetails: React.FC<Props> = ({ laptop: { shell, end }, fromSubagent, stopping, onStop, withOutput }) => {
  const { t } = useI18n();
  const isStopping = useForegroundShellStopping(shell.id) || stopping;
  const result = end ? resultOf(end) : null;
  const liveOutput = useShellOutput(shell.id, shell.directory, withOutput && result !== 'stopped');
  const output = React.useMemo(() => renderTerminalOutput(liveOutput).trimEnd(), [liveOutput]);
  const title = shell.title?.trim();
  return (
    <PetCard>
      <div className="session-card-head">
        <Icon name="terminal" className="size-4 shrink-0 text-muted-foreground" />
        <div className="flex min-w-0 flex-1 flex-col">
          <PetCardTitle dir={title ? 'auto' : 'ltr'} className={title ? undefined : 'line-clamp-4 font-mono typography-code font-normal'}>{title || shell.command}</PetCardTitle>
          {fromSubagent ? <span className="session-card-subtitle truncate typography-micro text-muted-foreground">{t('chat.backgroundShells.subagent')}</span> : null}
        </div>
      </div>
      <SessionCardPlanLine plan={null} />
      {title || output ? (
        <div className="session-card-body">
          <div className="session-card-now !gap-2">
            {title ? (
              <ScrollableOverlay as="pre" dir="ltr" outerClassName="max-h-[min(6rem,12dvh)]" className="m-0 whitespace-pre-wrap break-words font-mono typography-code text-muted-foreground" disableHorizontal>
                {shell.command}
              </ScrollableOverlay>
            ) : null}
            {output ? (
              <ToolScrollableSection outerClassName="rounded-[9px] bg-background" className="px-2.5 py-2" maxHeightClass="max-h-[min(12rem,22dvh)]" followKey={output} disableHorizontal>
                <pre dir="ltr" className="m-0 whitespace-pre-wrap break-words font-mono typography-code text-foreground">{output}</pre>
              </ToolScrollableSection>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className="session-card-foot typography-micro">
        <span className={cn('me-auto flex min-w-0 items-center gap-1.5', result === 'bad' && 'text-[var(--status-error)]', result === 'good' && 'text-[var(--status-success)]')}>
          {result ? t(RESULT_KEYS[result]) : (
            <>
              <span aria-hidden="true" className="inline-flex shrink-0"><SessionActivityIndicator state="running" sessionId={null} /></span>
              <span>{t('home.card.working')}{' · '}<ShellElapsed startedAt={shell.startedAt} /></span>
            </>
          )}
        </span>
        {result ? null : <PetCardStop label={t('chat.backgroundShells.stopAria', { command: title || shell.command })} stopping={isStopping} onStop={onStop} />}
      </div>
    </PetCard>
  );
};
