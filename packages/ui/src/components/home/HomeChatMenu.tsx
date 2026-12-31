import React from 'react';
import { Choice, ChatViewChoices } from '@/components/chat/components/ChatViewChoices';
import type { ChatViewOptions } from '@/components/chat/chatViewOptions';
import { Icon } from '@/components/icon/Icon';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { HOME_CHAT_VIEW, useHomeChatView, useHomeViewStore } from '@/stores/useHomeViewStore';

type Steps = Pick<ChatViewOptions, 'keepStepNotes' | 'showReasoningTraces' | 'expandAllSteps'>;
const LEVELS = [
  { id: 'low', label: 'home.detail.low', hint: 'home.detail.lowHint', steps: { keepStepNotes: false, showReasoningTraces: false, expandAllSteps: false } },
  { id: 'medium', label: 'home.detail.medium', hint: 'home.detail.mediumHint', steps: { keepStepNotes: true, showReasoningTraces: true, expandAllSteps: false } },
  { id: 'high', label: 'home.detail.high', hint: 'home.detail.highHint', steps: { keepStepNotes: true, showReasoningTraces: true, expandAllSteps: true } },
] as const satisfies readonly { id: string; label: string; hint: string; steps: Steps }[];

const levelOf = (view: ChatViewOptions): string => LEVELS.find(({ steps }) => (
  steps.keepStepNotes === view.keepStepNotes && steps.showReasoningTraces === view.showReasoningTraces && steps.expandAllSteps === view.expandAllSteps
))?.id ?? '';

export const HomeChatMenu: React.FC<{ session: Session }> = ({ session }) => {
  const { t } = useI18n();
  const view = useHomeChatView(session.id);
  const change = (next: Partial<ChatViewOptions>) => useHomeViewStore.getState().changeChatView(session.id, next);
  const isDefault = levelOf(view) === 'low' && view.openEditsWhileWorking === HOME_CHAT_VIEW.openEditsWhileWorking && view.stickyUserHeader;
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="ghost" className="app-region-no-drag" aria-label={t('chat.viewPill.options')}>
              <Icon name="equalizer-2" className={isDefault ? 'size-4' : 'size-4 text-primary'} />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{t('chat.viewPill.options')}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuRadioGroup
          value={levelOf(view)}
          onValueChange={(id: string) => {
            const level = LEVELS.find((entry) => entry.id === id);
            if (level) change(level.steps);
          }}
        >
          <DropdownMenuLabel>{t('home.detail.label')}</DropdownMenuLabel>
          {LEVELS.map(({ id, label, hint }) => (
            <DropdownMenuRadioItem key={id} value={id} closeOnClick={false}><Choice label={t(label)} hint={t(hint)} /></DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <ChatViewChoices options={view} onChange={change} />
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={view.stickyUserHeader} onCheckedChange={(stickyUserHeader: boolean) => change({ stickyUserHeader })} closeOnClick={false}>
          <Choice label={t('home.sticky.label')} hint={t('home.sticky.hint')} />
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
