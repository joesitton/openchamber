import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { ButtonTooltip } from '@/components/ui/action-toolbar';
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
import { useKeybind } from '@/hooks/useKeybind';
import { useWideEnoughForEdits } from '@/hooks/useWideEnoughForEdits';
import { isVSCodeRuntime } from '@/lib/desktop';
import { useI18n } from '@/lib/i18n';
import { formatShortcutForDisplay, getEffectiveShortcutCombo } from '@/lib/shortcuts';
import { cn } from '@/lib/utils';
import { useUIStore, type OpenEditsMode } from '@/stores/useUIStore';
import { areEditsOpen, nextOpenEditsMode } from '../lib/openEdits';
import { SceneMenu } from '../scenes/SceneMenu';
import { CHAT_CORNER_BUTTON_CLASS } from './chatCornerButton.styles';

const MODES = [
    { id: 'off', label: 'chat.viewPill.mode.off', hint: 'chat.viewPill.mode.offHint' },
    { id: 'auto', label: 'chat.viewPill.mode.auto', hint: 'chat.viewPill.mode.autoHint' },
    { id: 'always', label: 'chat.viewPill.mode.always', hint: 'chat.viewPill.mode.alwaysHint' },
] as const;

const Choice = ({ label, hint }: { label: string; hint: string }) => (
    <span className="flex min-w-0 flex-col">
        <span>{label}</span>
        <span className="typography-meta text-muted-foreground">{hint}</span>
    </span>
);

export function ChatViewPill({ hidden, belowNavigator }: { hidden: boolean; belowNavigator: boolean }) {
    const { t } = useI18n();
    const [measure, wide] = useWideEnoughForEdits();
    const mode = useUIStore((state) => state.openEditsWhileWorking);
    const setMode = useUIStore((state) => state.setOpenEditsWhileWorking);
    const expandAllSteps = useUIStore((state) => state.expandAllSteps);
    const setExpandAllSteps = useUIStore((state) => state.setExpandAllSteps);
    const showReasoningTraces = useUIStore((state) => state.showReasoningTraces);
    const setShowReasoningTraces = useUIStore((state) => state.setShowReasoningTraces);
    const keepStepNotes = useUIStore((state) => state.keepStepNotes);
    const setKeepStepNotes = useUIStore((state) => state.setKeepStepNotes);
    const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
    const open = areEditsOpen(mode, wide);

    const toggle = () => setMode(nextOpenEditsMode(mode, useUIStore.getState().lastOpenEditsMode, wide));
    useKeybind('toggle_live_edits', toggle);

    const shortcut = formatShortcutForDisplay(getEffectiveShortcutCombo('toggle_live_edits', shortcutOverrides));
    const state = mode === 'auto'
        ? t(open ? 'chat.viewPill.mode.auto' : 'chat.viewPill.state.autoClosed')
        : t(open ? 'chat.viewPill.state.on' : 'chat.viewPill.mode.off');

    return (
        <div ref={measure} className="pointer-events-none absolute inset-x-0 top-3 z-10">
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
                            <DropdownMenuRadioGroup value={mode} onValueChange={(value: OpenEditsMode) => setMode(value)}>
                                <DropdownMenuLabel className="flex items-center justify-between gap-2">
                                    {t('chat.viewPill.liveEdits')}
                                    {shortcut ? (
                                        <span
                                            className="typography-meta font-normal"
                                            title={t(open ? 'chat.viewPill.closeEdits' : 'chat.viewPill.openEdits')}
                                        >
                                            {shortcut}
                                        </span>
                                    ) : null}
                                </DropdownMenuLabel>
                                {MODES.map((item) => (
                                    <DropdownMenuRadioItem key={item.id} value={item.id} closeOnClick={false}>
                                        <Choice label={t(item.label)} hint={t(item.hint)} />
                                    </DropdownMenuRadioItem>
                                ))}
                            </DropdownMenuRadioGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuCheckboxItem checked={expandAllSteps} onCheckedChange={setExpandAllSteps} closeOnClick={false}>
                                <Choice label={t('chat.viewPill.steps')} hint={t('chat.viewPill.stepsHint')} />
                            </DropdownMenuCheckboxItem>
                            <DropdownMenuCheckboxItem checked={showReasoningTraces} onCheckedChange={setShowReasoningTraces} closeOnClick={false}>
                                <Choice label={t('chat.viewPill.thinking')} hint={t('chat.viewPill.thinkingHint')} />
                            </DropdownMenuCheckboxItem>
                            <DropdownMenuCheckboxItem checked={keepStepNotes} onCheckedChange={setKeepStepNotes} closeOnClick={false}>
                                <Choice label={t('chat.viewPill.notes')} hint={t('chat.viewPill.notesHint')} />
                            </DropdownMenuCheckboxItem>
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
