import React from 'react';
import {
    DropdownMenuCheckboxItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useI18n } from '@/lib/i18n';
import type { OpenEditsMode } from '@/stores/useUIStore';
import type { ChatViewOptions } from '../chatViewOptions';

const MODES = [
    { id: 'off', label: 'chat.viewPill.mode.off', hint: 'chat.viewPill.mode.offHint' },
    { id: 'auto', label: 'chat.viewPill.mode.auto', hint: 'chat.viewPill.mode.autoHint' },
    { id: 'always', label: 'chat.viewPill.mode.always', hint: 'chat.viewPill.mode.alwaysHint' },
] as const;

const SWITCHES = [
    { id: 'expandAllSteps', label: 'chat.viewPill.steps', hint: 'chat.viewPill.stepsHint' },
    { id: 'showReasoningTraces', label: 'chat.viewPill.thinking', hint: 'chat.viewPill.thinkingHint' },
    { id: 'keepStepNotes', label: 'chat.viewPill.notes', hint: 'chat.viewPill.notesHint' },
] as const;

type Choices = Pick<ChatViewOptions, 'openEditsWhileWorking' | (typeof SWITCHES)[number]['id']>;

export const Choice: React.FC<{ label: string; hint: string }> = ({ label, hint }) => (
    <span className="flex min-w-0 flex-col">
        <span>{label}</span>
        <span className="typography-meta text-muted-foreground">{hint}</span>
    </span>
);

export const ChatViewChoices: React.FC<{
    options: Choices;
    onChange: (change: Partial<Choices>) => void;
    shortcut?: React.ReactNode;
}> = ({ options, onChange, shortcut }) => {
    const { t } = useI18n();
    return (
        <>
            <DropdownMenuRadioGroup value={options.openEditsWhileWorking} onValueChange={(openEditsWhileWorking: OpenEditsMode) => onChange({ openEditsWhileWorking })}>
                <DropdownMenuLabel className="flex items-center justify-between gap-2">
                    {t('chat.viewPill.liveEdits')}
                    {shortcut}
                </DropdownMenuLabel>
                {MODES.map((item) => (
                    <DropdownMenuRadioItem key={item.id} value={item.id} closeOnClick={false}>
                        <Choice label={t(item.label)} hint={t(item.hint)} />
                    </DropdownMenuRadioItem>
                ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            {SWITCHES.map((item) => (
                <DropdownMenuCheckboxItem key={item.id} checked={options[item.id]} onCheckedChange={(checked: boolean) => onChange({ [item.id]: checked })} closeOnClick={false}>
                    <Choice label={t(item.label)} hint={t(item.hint)} />
                </DropdownMenuCheckboxItem>
            ))}
        </>
    );
};
