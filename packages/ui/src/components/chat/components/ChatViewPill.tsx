import React from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Icon } from '@/components/icon/Icon';
import { ButtonTooltip } from '@/components/ui/action-toolbar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useKeybind } from '@/hooks/useKeybind';
import { useWideEnoughForEdits } from '@/hooks/useWideEnoughForEdits';
import { isVSCodeRuntime } from '@/lib/desktop';
import { useI18n } from '@/lib/i18n';
import { formatShortcutForDisplay, getEffectiveShortcutCombo } from '@/lib/shortcuts';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { areEditsOpen, nextOpenEditsMode } from '../lib/openEdits';
import { SceneMenu } from '../scenes/SceneMenu';
import { CHAT_CORNER_BUTTON_CLASS } from './chatCornerButton.styles';
import { ChatViewChoices } from './ChatViewChoices';

export function ChatViewPill({ hidden, belowWorkStatusButton, belowNavigator }: {
    hidden: boolean;
    belowWorkStatusButton: boolean;
    belowNavigator: boolean;
}) {
    const { t } = useI18n();
    const [measure, wide] = useWideEnoughForEdits();
    const options = useUIStore(useShallow((state) => ({
        openEditsWhileWorking: state.openEditsWhileWorking,
        expandAllSteps: state.expandAllSteps,
        showReasoningTraces: state.showReasoningTraces,
        keepStepNotes: state.keepStepNotes,
    })));
    const mode = options.openEditsWhileWorking;
    const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
    const open = areEditsOpen(mode, wide);

    const change = (next: Partial<typeof options>) => {
        const store = useUIStore.getState();
        if (next.openEditsWhileWorking !== undefined) store.setOpenEditsWhileWorking(next.openEditsWhileWorking);
        if (next.expandAllSteps !== undefined) store.setExpandAllSteps(next.expandAllSteps);
        if (next.showReasoningTraces !== undefined) store.setShowReasoningTraces(next.showReasoningTraces);
        if (next.keepStepNotes !== undefined) store.setKeepStepNotes(next.keepStepNotes);
    };
    useKeybind('toggle_live_edits', () => {
        const { isHomeOpen, lastOpenEditsMode } = useUIStore.getState();
        if (isHomeOpen) return false;
        change({ openEditsWhileWorking: nextOpenEditsMode(mode, lastOpenEditsMode, wide) });
    });

    const shortcut = formatShortcutForDisplay(getEffectiveShortcutCombo('toggle_live_edits', shortcutOverrides));
    const state = mode === 'auto'
        ? t(open ? 'chat.viewPill.mode.auto' : 'chat.viewPill.state.autoClosed')
        : t(open ? 'chat.viewPill.state.on' : 'chat.viewPill.mode.off');

    return (
        <div ref={measure} className={cn('pointer-events-none absolute inset-x-0 z-10', belowWorkStatusButton ? 'top-11.5' : 'top-3')}>
            {hidden ? null : (
                <div
                    data-chat-view-pill
                    className={cn(
                        'oc-chat-corner-end absolute top-0 flex transition-transform duration-160 ease-out motion-reduce:transition-none',
                        belowNavigator && 'translate-y-8.5',
                    )}
                >
                    <DropdownMenu>
                        <ButtonTooltip side="bottom" label={t('chat.viewPill.options')}>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    aria-label={`${t('chat.viewPill.options')}. ${t('chat.viewPill.liveEdits')}: ${state}`}
                                    className={CHAT_CORNER_BUTTON_CLASS}
                                >
                                    <Icon name="equalizer-2" className={cn('size-3.5', open && 'text-primary')} />
                                </button>
                            </DropdownMenuTrigger>
                        </ButtonTooltip>
                        <DropdownMenuContent align="end" className="w-60" data-chat-view-pill>
                            <ChatViewChoices
                                options={options}
                                onChange={change}
                                shortcut={shortcut ? (
                                    <span
                                        className="typography-meta font-normal"
                                        title={t(open ? 'chat.viewPill.closeEdits' : 'chat.viewPill.openEdits')}
                                    >
                                        {shortcut}
                                    </span>
                                ) : null}
                            />
                            {isVSCodeRuntime() ? null : (
                                <>
                                    <DropdownMenuSeparator />
                                    <SceneMenu />
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            )}
        </div>
    );
}
