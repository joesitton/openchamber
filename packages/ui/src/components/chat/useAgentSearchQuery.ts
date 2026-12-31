import React from 'react';
import { useChatSurfaceMode } from './useChatSurfaceMode';

export function useAgentSearchQuery({ isOpen, returnsFocus, focusInput }: { isOpen: boolean; returnsFocus: boolean; focusInput: () => void }) {
    const [query, setQuery] = React.useState('');
    const focusesOnMount = useChatSurfaceMode() !== 'home';
    const wasOpenRef = React.useRef(isOpen);
    React.useEffect(() => {
        const wasOpen = wasOpenRef.current;
        wasOpenRef.current = isOpen;
        if (isOpen) return;
        setQuery('');
        if (!returnsFocus || !(wasOpen || focusesOnMount)) return;
        requestAnimationFrame(() => {
            if (wasOpen || !document.activeElement?.matches('[data-floating-panel-root]')) focusInput();
        });
    }, [focusInput, focusesOnMount, isOpen, returnsFocus]);
    return [query, setQuery] as const;
}
