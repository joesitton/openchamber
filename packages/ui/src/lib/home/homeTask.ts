import type { SessionTodo } from '@/stores/useSessionTodosStore';

/** What a session said last, and what the user asked since it last wrote its to-do list. */
export type HomeWords = { said: string; asked: string };

type HomeStep = 'done' | 'current' | 'todo';
export type HomeTask =
  | { kind: 'step'; position: number; text: string; steps: HomeStep[] }
  | { kind: 'asked'; text: string };

const TELLS_NOTHING_BELOW = 16;

/** The to-do item under way, or the user's own message when that is newer. "yes" and "go on" say nothing on a card. */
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
