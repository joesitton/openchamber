import React from 'react';

import { deepExpansionKey } from '../lib/turns/timelineRows';
import type { ToggleTurnActivity } from './types';

const TURN_EXPANSION_MAX = 4000;

let turnExpansion = new Map<string, boolean>();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const read = (): Map<string, boolean> => turnExpansion;

const change = (edit: (next: Map<string, boolean>) => void): void => {
    const next = new Map(turnExpansion);
    edit(next);
    while (next.size > TURN_EXPANSION_MAX) {
        const oldest = next.keys().next().value;
        if (oldest === undefined) break;
        next.delete(oldest);
    }
    turnExpansion = next;
    for (const listener of listeners) listener();
};

const write = (next: Map<string, boolean>, key: string, expanded: boolean): void => {
    next.delete(key);
    next.set(key, expanded);
};

const toggleTurnActivity: ToggleTurnActivity = (key, options) => {
    const deepKey = deepExpansionKey(key);
    const wasDeep = turnExpansion.get(key) === true && turnExpansion.get(deepKey) === true;
    const expanded = options?.deep ? !wasDeep : options?.open ?? turnExpansion.get(key) !== true;
    change((next) => {
        write(next, key, expanded);
        if (expanded && options?.deep) write(next, deepKey, true);
        else if (!expanded) next.delete(deepKey);
    });
};

const expandTurnActivity = (turnId: string): boolean => {
    if (turnExpansion.get(turnId) === true) return false;
    change((next) => write(next, turnId, true));
    return true;
};

export const useTurnExpansion = () => ({
    turnExpansion: React.useSyncExternalStore(subscribe, read, read),
    toggleTurnActivity,
    expandTurnActivity,
});
