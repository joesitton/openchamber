import React from 'react';

const WATCHED_TURNS_MAX = 4000;
const watchedTurns = new Set<string>();

const watchTurn = (turnId: string): void => {
    watchedTurns.add(turnId);
    if (watchedTurns.size <= WATCHED_TURNS_MAX) return;
    const oldest = watchedTurns.values().next().value;
    if (oldest !== undefined) watchedTurns.delete(oldest);
};

const watchedTurnsWith = (runningTurnId: string | undefined): ReadonlySet<string> => {
    if (runningTurnId !== undefined) watchTurn(runningTurnId);
    return new Set(watchedTurns);
};

export const useOpenEditTurns = (enabled: boolean, runningTurnId: string | undefined): ReadonlySet<string> | undefined => (
    React.useMemo(() => (enabled ? watchedTurnsWith(runningTurnId) : undefined), [enabled, runningTurnId])
);
