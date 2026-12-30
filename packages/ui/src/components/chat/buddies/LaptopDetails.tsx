import React from 'react';

import { useForegroundShellStopping } from '@/components/chat/message/parts/foregroundShellStop';
import { renderTerminalOutput } from '@/components/chat/message/parts/toolOutput';
import { ToolScrollableSection } from '@/components/chat/message/parts/toolRow/ToolScrollableSection';
import { useShellOutput } from '@/components/chat/message/parts/useShellOutput';
import { ShellElapsed } from '@/components/chat/ShellElapsed';
import { Button, ButtonFeedback } from '@/components/ui/button';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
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
    <div data-laptop-details={withOutput ? '' : undefined} className="min-w-0">
      <div className="flex min-h-7 items-center gap-2.5">
        <span dir={title ? 'auto' : 'ltr'} className={cn('min-w-0 flex-1', title ? 'truncate typography-ui-label font-semibold' : 'line-clamp-4 break-words font-mono typography-code')}>
          {title ?? shell.command}
        </span>
        {fromSubagent ? <span className="shrink-0 typography-meta text-muted-foreground">{t('chat.backgroundShells.subagent')}</span> : null}
        {result ? (
          <span className={cn('shrink-0 typography-meta', result === 'bad' ? 'text-[var(--status-error)]' : result === 'good' ? 'text-[var(--status-success)]' : 'text-muted-foreground')}>
            {t(RESULT_KEYS[result])}
          </span>
        ) : (
          <>
            <ShellElapsed startedAt={shell.startedAt} />
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isStopping}
              aria-busy={isStopping}
              onClick={onStop}
              aria-label={t('chat.backgroundShells.stopAria', { command: shell.command })}
              className="shrink-0 typography-meta"
            >
              <ButtonFeedback state={isStopping ? 'pending' : null}>{t('chat.backgroundShells.stop')}</ButtonFeedback>
            </Button>
          </>
        )}
      </div>
      {title ? (
        <ScrollableOverlay as="pre" dir="ltr" outerClassName="max-h-[min(6rem,12dvh)]" className="m-0 whitespace-pre-wrap break-words font-mono typography-code text-muted-foreground" disableHorizontal>
          {shell.command}
        </ScrollableOverlay>
      ) : null}
      {output ? (
        <ToolScrollableSection outerClassName="mt-2 rounded-[9px] bg-background" className="px-2.5 py-2" maxHeightClass="max-h-[min(12rem,22dvh)]" followKey={output} disableHorizontal>
          <pre dir="ltr" className="m-0 whitespace-pre-wrap break-words font-mono typography-code text-foreground">{output}</pre>
        </ToolScrollableSection>
      ) : null}
    </div>
  );
};
