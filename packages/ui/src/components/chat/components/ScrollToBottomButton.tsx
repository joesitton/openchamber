import React from 'react';

import { Icon } from "@/components/icon/Icon";
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ShimmerText } from '@/components/ui/shimmer-text';
import { useI18n } from '@/lib/i18n';
import { useAgentStatusLabel } from '@/hooks/useAgentStatusLabel';
import { useAssistantStatus } from '@/hooks/useAssistantStatus';
import { useBackgroundSessionWork } from '@/hooks/useBackgroundSessionWork';
import { useBuddiesShown } from '@/hooks/useBuddiesShown';
import { useConfigStore } from '@/stores/useConfigStore';
import { getProviderModelDisplayName } from '@/lib/modelDisplay';
import { BackgroundWorkButton } from './BackgroundWorkButton';
import { registerFloatingPanelClearanceReader } from '@/components/chat/composer/state/composerInsetReaders';

const ScrollAction: React.FC<{ onClick: () => void; children?: React.ReactNode }> = ({ onClick, children }) => {
    const { t } = useI18n();
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    onClick={onClick}
                    aria-label={t('chat.scrollToBottom.aria')}
                    data-scroll-action
                    className={cn(
                        'oc-control-focus relative inline-flex cursor-pointer! h-[calc(2.25rem-2px)] min-w-0 max-w-full flex-1 items-center rounded-full [corner-shape:round] text-start text-muted-foreground',
                        'transition-[color,background-color] duration-150 ease-[ease] hover:text-foreground active:text-foreground',
                        'hover:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] active:bg-[color-mix(in_srgb,var(--foreground)_14%,transparent)]',
                        'before:absolute before:inset-0 active:before:-inset-2',
                    )}
                >
                    <span className="flex h-full w-[calc(2.25rem-2px)] flex-1 shrink-0 basis-[calc(2.25rem-2px)] items-center justify-center">
                        <Icon name="arrow-down" className="size-5" />
                    </span>
                    {children}
                </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>{t('chat.scrollToBottom.aria')}</TooltipContent>
        </Tooltip>
    );
};

const WorkingPillBody: React.FC<{ onClick: () => void }> = ({ onClick }) => {
    const { activeModel, working } = useAssistantStatus();
    const providers = useConfigStore((state) => state.providers);
    const backgroundWork = useBackgroundSessionWork();

    const modelName = React.useMemo(() => {
        if (!activeModel) return null;
        const provider = providers.find((candidate) => candidate.id === activeModel.providerId);
        return getProviderModelDisplayName(provider, activeModel.modelId) || null;
    }, [activeModel, providers]);

    const besideBuddy = useBuddiesShown();
    const label = useAgentStatusLabel(working.isWorking ? working.status : null, modelName);
    if (!label) return <ScrollAction onClick={onClick} />;

    return (
        <>
            <ScrollAction onClick={onClick}>
                {besideBuddy ? null : <span className={cn('-ms-px flex min-w-0 items-center', working.canBackground ? 'pe-1' : 'pe-2')}>
                    <ShimmerText className="min-w-0 truncate text-[0.8125rem] leading-5 text-muted-foreground">
                        {label}
                    </ShimmerText>
                </span>}
            </ScrollAction>
            {working.canBackground ? <BackgroundWorkButton onClick={backgroundWork} className="me-0.5 h-6 w-6" /> : null}
        </>
    );
};

interface ScrollToBottomButtonProps {
    visible: boolean;
    working?: boolean;
    onClick: () => void;
}

const ScrollToBottomButton: React.FC<ScrollToBottomButtonProps> = ({ visible, working = false, onClick }) => {
    return (
        <div
            ref={registerFloatingPanelClearanceReader}
            className={cn(
                'pointer-events-none absolute bottom-full inset-x-0 mb-[calc(0.5rem+var(--oc-buddy-row-height,0px))] transition-opacity duration-100',
                visible ? 'opacity-100' : 'opacity-0',
            )}
            style={{ transform: 'translateY(calc(-1 * var(--chat-floating-panel-clearance, 0px)))' }}
        >
            <div className="chat-input-column flex justify-center">
                <div className="inline-flex max-w-full rounded-full transition-[scale] duration-[160ms] ease-[var(--oc-ease-out)] motion-safe:has-[[data-scroll-action]:active]:scale-[0.97] shadow-[0_2px_6px_-2px_rgb(0_0_0_/_0.10)] dark:shadow-[0_2px_6px_-2px_rgb(0_0_0_/_0.35)]">
                <div
                    className={cn(
                        'oc-surface-floating inline-flex min-h-9 max-w-full items-center rounded-full [corner-shape:round]',
                        'border border-black/[0.06] dark:border-white/[0.08]',
                        visible ? 'pointer-events-auto' : 'pointer-events-none',
                    )}
                >
                    {working && visible ? <WorkingPillBody onClick={onClick} /> : <ScrollAction onClick={onClick} />}
                </div>
                </div>
            </div>
        </div>
    );
};

export default React.memo(ScrollToBottomButton);
