import type { SessionTodo } from '@/stores/useSessionTodosStore';

export type SessionPlan = { position: number; text: string; steps: Array<'done' | 'current' | 'todo'>; texts: string[] };

export const sessionPlanOf = (todos: readonly SessionTodo[]): SessionPlan | null => {
  const items = todos.filter((todo) => todo.status !== 'cancelled');
  const underWay = items.findIndex((todo) => todo.status === 'in_progress');
  const at = underWay === -1 ? items.findIndex((todo) => todo.status === 'pending') : underWay;
  if (at === -1) return null;
  return {
    position: at + 1,
    text: items[at].content,
    steps: items.map((todo, index) => (index === at ? 'current' : todo.status === 'completed' ? 'done' : 'todo')),
    texts: items.map((todo) => todo.content),
  };
};
