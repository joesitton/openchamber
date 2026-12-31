import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { BackgroundWorkButton } from './BackgroundWorkButton';

const PRESSABLE = 'oc-control-focus relative cursor-pointer! before:absolute before:inset-0 active:before:-inset-2 rounded-full [corner-shape:round] text-muted-foreground transition-[color,background-color] duration-150 ease-[ease] hover:text-foreground active:text-foreground hover:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] active:bg-[color-mix(in_srgb,var(--foreground)_14%,transparent)]';

const FloatingShell: React.FC<{ children: React.ReactNode; isUsable?: boolean }> = ({ children, isUsable = true }) => (
    <div
        inert={!isUsable}
        className={cn(
            'inline-flex min-w-0 rounded-full shadow-[0_2px_6px_-2px_rgb(0_0_0_/_0.10)] transition-[scale,opacity] duration-[160ms] ease-[var(--oc-ease-out)] motion-safe:has-[button:active]:scale-[0.97] dark:shadow-[0_2px_6px_-2px_rgb(0_0_0_/_0.35)]',
            isUsable ? 'pointer-events-auto' : 'pointer-events-none opacity-0',
        )}
    >
        <div className="oc-surface-floating inline-flex h-9 min-w-9 max-w-full items-center justify-center rounded-full border border-black/[0.06] [corner-shape:round] dark:border-white/[0.08]">
            {children}
        </div>
    </div>
);

interface CentredChatButtonsProps {
    canJump: boolean;
    onJump: () => void;
    onBackground?: () => void;
    label?: React.ReactNode;
}

export const CentredChatButtons: React.FC<CentredChatButtonsProps> = ({ canJump, onJump, onBackground, label }) => {
    const { t } = useI18n();
    return (
        <div className="flex max-w-full justify-center gap-2">
            {canJump || !onBackground ? (
                <FloatingShell isUsable={canJump}>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                onClick={onJump}
                                aria-label={t('chat.scrollToBottom.aria')}
                                className={cn(PRESSABLE, 'inline-flex h-full min-w-0 max-w-full items-center text-start')}
                            >
                                <span className="flex size-[calc(2.25rem-2px)] shrink-0 items-center justify-center">
                                    <Icon name="arrow-down" className="size-5" />
                                </span>
                                {label}
                            </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" sideOffset={6}>{t('chat.scrollToBottom.aria')}</TooltipContent>
                    </Tooltip>
                </FloatingShell>
            ) : null}
            {onBackground ? (
                <FloatingShell>
                    <BackgroundWorkButton onClick={onBackground} className={cn(PRESSABLE, 'size-[calc(2.25rem-2px)] [&_svg]:size-5')} />
                </FloatingShell>
            ) : null}
        </div>
    );
};
