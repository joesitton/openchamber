import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { useWorkStatusToggle } from '@/components/layout/useWorkStatusToggle';
import { ButtonTooltip, TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CHAT_CORNER_BUTTON_CLASS } from './chatCornerButton.styles';

export function ChatWorkStatusButton({ hidden }: { hidden: boolean }) {
    const { t } = useI18n();
    const { active, label, shortcut, toggle } = useWorkStatusToggle(true);
    if (hidden) return null;
    return (
        <div className="pointer-events-none relative z-10 h-0 shrink-0">
            <div className="oc-chat-corner-end absolute top-3 flex">
                <ButtonTooltip side="bottom" label={<TooltipLabelWithShortcut label={label} shortcut={shortcut} />}>
                    <button
                        type="button"
                        data-work-status-toggle="true"
                        aria-pressed={active}
                        aria-label={t('header.workStatusPanel.toggleAria')}
                        onClick={toggle}
                        className={CHAT_CORNER_BUTTON_CLASS}
                    >
                        <Icon name="panel-card" className={cn('size-3.5', active && 'text-primary')} />
                    </button>
                </ButtonTooltip>
            </div>
        </div>
    );
}
