import React from 'react';

import { ShimmerText } from '@/components/ui/shimmer-text';
import { useAgentStatusLabel } from '@/hooks/useAgentStatusLabel';
import { useAssistantStatus } from '@/hooks/useAssistantStatus';
import { useBackgroundSessionWork } from '@/hooks/useBackgroundSessionWork';
import { usePetsShown } from '@/hooks/usePetsShown';
import { useConfigStore } from '@/stores/useConfigStore';
import { getProviderModelDisplayName } from '@/lib/modelDisplay';
import { registerFloatingPanelClearanceReader } from '@/components/chat/composer/state/composerInsetReaders';
import { CentredChatButtons } from './CentredChatButtons';

const WorkingButtons: React.FC<{ canJump: boolean; besidePet: boolean; isOnHeldLaptop: boolean; onJump: () => void }> = ({ canJump, besidePet, isOnHeldLaptop, onJump }) => {
    const { activeModel, working } = useAssistantStatus();
    const providers = useConfigStore((state) => state.providers);
    const backgroundWork = useBackgroundSessionWork();

    const modelName = React.useMemo(() => {
        if (!activeModel) return null;
        const provider = providers.find((candidate) => candidate.id === activeModel.providerId);
        return getProviderModelDisplayName(provider, activeModel.modelId) || null;
    }, [activeModel, providers]);

    const label = useAgentStatusLabel(working.isWorking ? working.status : null, modelName);

    return (
        <CentredChatButtons
            canJump={canJump}
            onJump={onJump}
            onBackground={working.canBackground && !isOnHeldLaptop ? backgroundWork : undefined}
            label={label && !besidePet ? (
                <span className="-ms-1 flex min-w-0 items-center pe-3">
                    <ShimmerText className="min-w-0 truncate text-[0.8125rem] leading-5 text-muted-foreground">
                        {label}
                    </ShimmerText>
                </span>
            ) : null}
        />
    );
};

interface ScrollToBottomButtonProps {
    visible: boolean;
    working?: boolean;
    isOnHeldLaptop: boolean;
    onClick: () => void;
}

const ScrollToBottomButton: React.FC<ScrollToBottomButtonProps> = ({ visible, working = false, isOnHeldLaptop, onClick }) => {
    const besidePet = usePetsShown();
    return (
        <div
            ref={registerFloatingPanelClearanceReader}
            className="pointer-events-none absolute bottom-full inset-x-0 z-10 mb-2"
            style={{ transform: 'translateY(calc(-1 * var(--chat-floating-panel-clearance, 0px)))' }}
        >
            <div className="chat-input-column">
                {working && (visible || besidePet)
                    ? <WorkingButtons canJump={visible} besidePet={besidePet} isOnHeldLaptop={isOnHeldLaptop} onJump={onClick} />
                    : <CentredChatButtons canJump={visible} onJump={onClick} />}
            </div>
        </div>
    );
};

export default React.memo(ScrollToBottomButton);
