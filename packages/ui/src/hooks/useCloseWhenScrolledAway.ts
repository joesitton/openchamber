import React from 'react';

const LISTENER = { capture: true, passive: true } as const;

let pointerRests = false;
const waiting = new Set<(event: PointerEvent) => void>();

const dropWaiting = () => waiting.clear();

const onPointerMove = (event: PointerEvent) => {
    if (event.movementX === 0 && event.movementY === 0) return;
    pointerRests = false;
    document.removeEventListener('pointermove', onPointerMove, LISTENER);
    document.removeEventListener('pointerdown', dropWaiting, LISTENER);
    const callbacks = [...waiting];
    waiting.clear();
    for (const callback of callbacks) callback(event);
};

const waitForPointerMove = () => {
    pointerRests = true;
    document.addEventListener('pointermove', onPointerMove, LISTENER);
    document.addEventListener('pointerdown', dropWaiting, LISTENER);
};

export const pointerRestsAfterScroll = () => pointerRests;

export const onNextPointerMove = (callback: (event: PointerEvent) => void): (() => void) => {
    waiting.add(callback);
    return () => { waiting.delete(callback); };
};

export const reenterOnNextPointerMove = (trigger: Element) => onNextPointerMove((event) => {
    if (!(event.target instanceof Node) || !trigger.contains(event.target)) return;
    trigger.dispatchEvent(new MouseEvent('mouseenter', { clientX: event.clientX, clientY: event.clientY }));
});

export function useCloseWhenScrolledAway(anchor: Element | null, close: () => void) {
    const closeRef = React.useRef(close);
    React.useEffect(() => {
        closeRef.current = close;
    });
    React.useEffect(() => {
        if (!anchor) return;
        const start = anchor.getBoundingClientRect();
        const onScroll = (event: Event) => {
            if (!(event.target instanceof Node) || !event.target.contains(anchor)) return;
            const now = anchor.getBoundingClientRect();
            if (Math.abs(now.left - start.left) <= 1 && Math.abs(now.top - start.top) <= 1) return;
            waitForPointerMove();
            closeRef.current();
        };
        document.addEventListener('scroll', onScroll, LISTENER);
        return () => document.removeEventListener('scroll', onScroll, LISTENER);
    }, [anchor]);
}
