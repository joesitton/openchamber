import React from 'react';
import type { OpenEditsMode } from '@/stores/useUIStore';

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

export const useOpenEditTurns = (mode: OpenEditsMode, wide: boolean, runningTurnId: string | undefined, latestTurnId: string | undefined): ReadonlySet<string> | undefined => {
    const enabled = mode !== 'off';
    const [wasEnabled, setWasEnabled] = React.useState(enabled);
    if (wasEnabled !== enabled) {
        setWasEnabled(enabled);
        if (enabled && latestTurnId !== undefined) watchTurn(latestTurnId);
    }
    const turns = React.useMemo(() => (enabled ? watchedTurnsWith(runningTurnId) : undefined), [enabled, runningTurnId]);
    return mode === 'auto' && !wide ? undefined : turns;
};
