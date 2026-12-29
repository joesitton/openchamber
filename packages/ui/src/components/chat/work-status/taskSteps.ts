import { useSessionTodos, type SessionTodo } from '@/stores/useSessionTodosStore';
import { useIsPageWaiting } from '@/sync/global-blocking-requests';
import { useScopedBlockingForms, useScopedBlockingPermissions } from '@/sync/sync-context';
import { shouldFoldRows } from './listFold';

const STEPS_SHOWN = 5;

type TaskStepState = 'done' | 'current' | 'blocked' | 'todo';
export type TaskStep = { text: string; state: TaskStepState };
type WaitingFor = 'permission' | 'answer' | null;

export const isActive = (step: TaskStep): boolean => step.state === 'current' || step.state === 'blocked';

const STEP_STATE = {
  completed: 'done',
  in_progress: 'current',
  pending: 'todo',
} satisfies Record<Exclude<SessionTodo['status'], 'cancelled'>, TaskStepState>;

const useWaitingFor = (sessionId: string | null, directory: string | undefined): WaitingFor => {
  const permissions = useScopedBlockingPermissions(sessionId, directory);
  const forms = useScopedBlockingForms(sessionId, directory);
  const pageWaiting = useIsPageWaiting(sessionId);
  if (permissions.length > 0) return 'permission';
  return forms.length > 0 || pageWaiting ? 'answer' : null;
};

export const useTaskSteps = (sessionId: string | null, directory: string | null) => {
  const todos = useSessionTodos(sessionId);
  const waitingFor = useWaitingFor(sessionId, directory ?? undefined);
  const steps = todos.flatMap(({ content, status }): TaskStep[] => {
    if (status === 'cancelled') return [];
    const state = STEP_STATE[status];
    return [{ text: content, state: state === 'current' && waitingFor ? 'blocked' : state }];
  });
  return {
    steps,
    doneCount: steps.filter((step) => step.state === 'done').length,
    active: steps.find(isActive),
    waitingFor,
  };
};

export const shownStepRange = (steps: readonly TaskStep[]) => {
  const active = steps.findIndex(isActive);
  const next = active === -1 ? steps.findIndex((step) => step.state === 'todo') : active;
  const focus = next === -1 ? steps.length : next;
  const from = Math.max(0, Math.min(focus - 1, steps.length - STEPS_SHOWN));
  const to = Math.min(steps.length, Math.max(from + STEPS_SHOWN, steps.map(isActive).lastIndexOf(true) + 1));
  return {
    from: shouldFoldRows(from, 0) ? from : 0,
    to: shouldFoldRows(steps.length, to) ? to : steps.length,
  };
};
