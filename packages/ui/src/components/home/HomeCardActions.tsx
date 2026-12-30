import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { HomeChatMenu } from './HomeChatMenu';

export const HomeCardActions: React.FC<{ session: Session; onOpenFull: () => void }> = ({ session, onOpenFull }) => {
  const { t } = useI18n();
  return (
    <span className="-me-1.5 flex shrink-0 items-center">
      <HomeChatMenu session={session} />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button size="icon" variant="ghost" className="app-region-no-drag" aria-label={t('contextPanel.tab.menu.openInMainChat')} onClick={onOpenFull}>
            <Icon name="external-link" className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('contextPanel.tab.menu.openInMainChat')}</TooltipContent>
      </Tooltip>
    </span>
  );
};
