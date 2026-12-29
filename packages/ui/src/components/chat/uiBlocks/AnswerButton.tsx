import React from 'react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { ANSWER_FILL } from './answerFill';
import { buttonControl, FormContext } from './blockForm';

const ANSWER_STATE = {
  open: '',
  chosen: 'bg-[color-mix(in_srgb,var(--primary-base)_18%,transparent)] text-[var(--primary-text)] hover:bg-[color-mix(in_srgb,var(--primary-base)_24%,transparent)] active:bg-[color-mix(in_srgb,var(--primary-base)_28%,transparent)] disabled:opacity-100',
  passed: 'bg-[color-mix(in_srgb,var(--foreground)_3%,transparent)] text-[color-mix(in_srgb,var(--foreground)_50%,transparent)] disabled:opacity-100',
};

export function AnswerButton({ label, primary, decision, disabled, onPress }: {
  label: string;
  primary: boolean;
  decision: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const form = React.useContext(FormContext);
  const chosen = form.chosen.get(decision) === label;
  const state = chosen ? 'chosen' : form.disabled && form.chosen.size > 0 ? 'passed' : 'open';
  const recommended = primary && state === 'open' && !form.chosen.has(decision);
  return (
    <Button
      type="button"
      variant={recommended ? 'default' : 'secondary'}
      className={cn('h-auto min-h-8 w-fit max-w-full px-3.5 py-1 whitespace-normal [overflow-wrap:anywhere]', recommended && ANSWER_FILL, ANSWER_STATE[state])}
      data-answer={state}
      aria-pressed={chosen}
      aria-busy={chosen && form.feedback(buttonControl(decision)) === 'pending'}
      disabled={disabled}
      onClick={onPress}
    >
      <span className="min-w-0">{label}</span>
    </Button>
  );
}

export function SendingLine() {
  const { t } = useI18n();
  return (
    <span role="status" className="typography-meta text-muted-foreground transition-opacity delay-500 duration-150 starting:opacity-0">
      {t('chat.uiBlock.sending')}
    </span>
  );
}
