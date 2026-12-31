import * as React from 'react';

import type { TodoItem } from '@/lib/opencode/tools';
import { cn } from '@/lib/utils';
import { TodoMark } from '../../TodoMark';

export const TodoWriteList: React.FC<{ items: TodoItem[] }> = ({ items }) => (
    <ul className="todo-rail min-w-0">
        {items.map((item, index) => {
            const settled = item.status === 'completed' || item.status === 'cancelled';
            return (
                <li key={`${index}-${item.content}`} data-todo={item.status} className="flex min-w-0 items-start gap-2.5 py-0.5 typography-meta [--todo-mark-y:calc(0.125rem+0.5lh)]">
                    <span className="flex h-[1lh] shrink-0"><TodoMark status={item.status} /></span>
                    <span dir="auto" className={cn('min-w-0 whitespace-pre-wrap break-words', settled ? 'text-muted-foreground line-through' : 'text-foreground')}>
                        {item.content}
                    </span>
                </li>
            );
        })}
    </ul>
);
