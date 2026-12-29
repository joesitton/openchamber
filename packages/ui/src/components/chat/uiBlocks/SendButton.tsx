import { Button, ButtonFeedback } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ANSWER_FILL } from './answerFill';
import type { ControlFeedback } from './useBlockDelivery';

export function SendButton({ label, disabled, feedback, onSend }: { label: string; disabled: boolean; feedback: ControlFeedback; onSend: () => void }) {
  return (
    <Button type="button" className={cn('w-fit', ANSWER_FILL)} disabled={disabled} aria-busy={feedback === 'pending'} onClick={onSend}>
      <ButtonFeedback state={feedback}>{label}</ButtonFeedback>
    </Button>
  );
}
