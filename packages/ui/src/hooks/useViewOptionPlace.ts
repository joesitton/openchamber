import React from 'react';
import { useStore } from 'zustand';

import type { MessageViewportAnchor, ViewportAnchorAlignment } from '@/components/chat/lib/scroll/messageViewportAnchor';
import { holdPosition } from '@/components/chat/lib/scroll/positionHold';
import { onNavigationRelease } from '@/components/chat/lib/scroll/timelineScrollIntent';
import { useChatViewOptionsSource, type ChatViewOptions } from '@/components/chat/chatViewOptions';

const MOVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Enter']);
const MOVE_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
const ignore = () => {};

const viewOf = (state: ChatViewOptions): string => (
    [state.openEditsWhileWorking !== 'off', state.expandAllSteps, state.showReasoningTraces, state.keepStepNotes].join()
);

const rowOnlyAnchor = (rowKey: string | undefined, offsetTop: number): MessageViewportAnchor => ({ messageId: '', rowKey, offsetTop });

const readRow = (scrollNode: HTMLElement): MessageViewportAnchor | null => {
    const { top } = scrollNode.getBoundingClientRect();
    for (const row of scrollNode.querySelectorAll<HTMLElement>('[data-list-row]')) {
        if (row.parentElement?.hasAttribute('data-sticky-row')) continue;
        const rect = row.getBoundingClientRect();
        if (rect.bottom > top + 1) return rowOnlyAnchor(row.dataset.listRow, rect.top - top);
    }
    return null;
};

export const useViewOptionPlace = ({ sessionKey, columnRef, scrollNode, userOwnsScroll, takeViewport, messageListRef }: {
    sessionKey: string | null;
    columnRef: React.RefObject<HTMLElement | null>;
    scrollNode: HTMLElement | null;
    userOwnsScroll: boolean;
    takeViewport: () => void;
    messageListRef: React.RefObject<{ alignViewportAnchor: (anchor: MessageViewportAnchor) => ViewportAnchorAlignment } | null>;
}): void => {
    const options = useChatViewOptionsSource();
    const view = useStore(options, viewOf);
    const userOwnsScrollRef = React.useRef(userOwnsScroll);
    userOwnsScrollRef.current = userOwnsScroll;
    const leftRef = React.useRef<{ view: string; row: MessageViewportAnchor } | null>(null);
    const returnRef = React.useRef<MessageViewportAnchor | null>(null);
    const holdRef = React.useRef<{ cancel: () => void } | null>(null);

    React.useEffect(() => {
        const column = columnRef.current;
        if (!column || !scrollNode) return;
        const forget = (event: Event) => {
            if (event.target instanceof Element && event.target.closest('[data-chat-view-pill]')) return;
            if (event instanceof KeyboardEvent && !MOVE_KEYS.has(event.key)) return;
            holdRef.current?.cancel();
            leftRef.current = null;
        };
        const stopRelease = onNavigationRelease(scrollNode, () => holdRef.current?.cancel());
        for (const name of MOVE_EVENTS) column.addEventListener(name, forget, { capture: true, passive: true });
        const stop = options.subscribe((state, previous) => {
            const next = viewOf(state);
            const before = viewOf(previous);
            if (next === before) return;
            holdRef.current?.cancel();
            const left = leftRef.current;
            returnRef.current = left?.view === next ? left.row : null;
            const row = userOwnsScrollRef.current ? readRow(scrollNode) : null;
            if (row) leftRef.current = { view: before, row };
            else if (returnRef.current) leftRef.current = null;
        });
        return () => {
            holdRef.current?.cancel();
            leftRef.current = null;
            stop();
            stopRelease();
            for (const name of MOVE_EVENTS) column.removeEventListener(name, forget, { capture: true });
        };
    }, [columnRef, options, scrollNode, sessionKey]);

    React.useLayoutEffect(() => {
        const row = returnRef.current;
        returnRef.current = null;
        if (!row || !scrollNode) return;
        const align = (): ViewportAnchorAlignment => {
            const result = messageListRef.current?.alignViewportAnchor(row) ?? 'missing';
            const stoppedShort = result === 'aligned' && readRow(scrollNode)?.rowKey !== row.rowKey;
            return stoppedShort ? 'moved' : result;
        };
        const first = align();
        if (first === 'missing') return;
        takeViewport();
        holdRef.current = holdPosition({
            node: scrollNode,
            messageId: row.messageId,
            first,
            align,
            isCurrent: () => scrollNode.isConnected,
            waitForRow: false,
            onSettled: takeViewport,
            onInput: ignore,
            onLost: ignore,
            onFinish: ignore,
        });
    }, [messageListRef, scrollNode, takeViewport, view]);
};
