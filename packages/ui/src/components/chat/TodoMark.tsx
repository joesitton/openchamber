import React from 'react';
import { Icon } from '@/components/icon/Icon';
import type { TodoItem } from '@/lib/opencode/tools';
import { TODO_STATUS_ICON } from './todoStatus';
import '@/styles/todo-rail.css';

export const TodoMark: React.FC<{ status: TodoItem['status'] }> = ({ status }) => {
  const { name, color } = TODO_STATUS_ICON[status];
  return (
    <span aria-hidden="true" className="todo-mark">
      <Icon name={name} style={{ color: color ?? 'var(--muted-foreground)' }} />
    </span>
  );
};
