import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { ButtonTooltip, TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';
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
import { useI18n } from '@/lib/i18n';
import { formatShortcutForDisplay, getEffectiveShortcutCombo } from '@/lib/shortcuts';
import { cn } from '@/lib/utils';
import { useUIStore, type OpenEditsMode } from '@/stores/useUIStore';
import { areEditsOpen, nextOpenEditsMode } from '../lib/openEdits';

const BUTTON_CLASS = 'h-7 items-center rounded-full [corner-shape:round] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring';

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

export function ChatViewPill({ hidden }: { hidden: boolean }) {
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

    const state = mode === 'auto'
        ? t(open ? 'chat.viewPill.mode.auto' : 'chat.viewPill.state.autoClosed')
        : t(open ? 'chat.viewPill.state.on' : 'chat.viewPill.mode.off');

    return (
        <div ref={measure} className="oc-chat-view-pill-area pointer-events-none absolute inset-x-0 top-3 z-10">
            {hidden ? null : (
                <div
                    data-chat-view-pill
                    className="oc-chat-view-pill oc-surface-floating oc-glass-floating pointer-events-auto absolute top-0 flex h-7 rounded-full typography-meta [corner-shape:round]"
                >
                    <ButtonTooltip
                        side="bottom"
                        label={<TooltipLabelWithShortcut
                            label={t(open ? 'chat.viewPill.closeEdits' : 'chat.viewPill.openEdits')}
                            shortcut={formatShortcutForDisplay(getEffectiveShortcutCombo('toggle_live_edits', shortcutOverrides))}
                        />}
                    >
                        <button
                            type="button"
                            aria-pressed={open}
                            aria-label={`${t('chat.viewPill.liveEdits')}: ${state}`}
                            className={cn(BUTTON_CLASS, 'oc-chat-view-pill-label min-w-0 gap-1.5 ps-3 pe-2 whitespace-nowrap', open && 'text-foreground')}
                            onClick={toggle}
                        >
                            <span className="truncate">{t('chat.viewPill.liveEdits')}</span>
                            <span className="shrink-0 text-muted-foreground">{state}</span>
                        </button>
                    </ButtonTooltip>
                    <DropdownMenu>
                        <ButtonTooltip side="bottom" label={t('chat.viewPill.options')}>
                            <DropdownMenuTrigger asChild>
                                <button type="button" aria-label={t('chat.viewPill.options')} className={cn(BUTTON_CLASS, 'flex w-7 shrink-0 justify-center')}>
                                    <Icon name="equalizer-2" className="size-3.5" />
                                </button>
                            </DropdownMenuTrigger>
                        </ButtonTooltip>
                        <DropdownMenuContent align="end" className="w-60" data-chat-view-pill>
                            <DropdownMenuRadioGroup value={mode} onValueChange={(value: OpenEditsMode) => setMode(value)}>
                                <DropdownMenuLabel>{t('chat.viewPill.liveEdits')}</DropdownMenuLabel>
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
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            )}
        </div>
    );
}
