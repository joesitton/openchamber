import type { SessionTodo } from '@/stores/useSessionTodosStore';

export type HomeTotals = { steps: number; files: number; additions: number; deletions: number };
export type HomeWords = { said: string; asked: string; totals: HomeTotals | null };

type HomeStep = 'done' | 'current' | 'todo';
type HomeTask =
  | { kind: 'step'; position: number; text: string; steps: HomeStep[] }
  | { kind: 'asked'; text: string };

const TELLS_NOTHING_BELOW = 16;

export const homeTaskOf = (todos: readonly SessionTodo[], asked: string): HomeTask | null => {
  if (asked.length >= TELLS_NOTHING_BELOW) return { kind: 'asked', text: asked };
  const items = todos.filter((todo) => todo.status !== 'cancelled');
  const underWay = items.findIndex((todo) => todo.status === 'in_progress');
  const at = underWay === -1 ? items.findIndex((todo) => todo.status === 'pending') : underWay;
  if (at === -1) return null;
  return {
    kind: 'step',
    position: at + 1,
    text: items[at].content,
    steps: items.map((todo, index) => (index === at ? 'current' : todo.status === 'completed' ? 'done' : 'todo')),
  };
};
