import React from 'react';
import {
    forgetComposerSlot,
    recordComposerSlotHeight,
    workingTailInset,
} from '@/components/chat/composer/state/composerTailInset';
import {
    publishComposerInsets,
    withdrawComposerInsets,
} from '@/components/chat/composer/state/composerInsetReaders';
import { useComposerWorkingReserve } from '@/hooks/useComposerWorkingReserve';
import { readMotionVariable } from '@/lib/motion/useSizeMorph';

const DRAFT_EXIT_DURATION_MS = 120;
const COMPOSER_MOVE_DURATION_MS = 180;

export const useComposerPresentation = ({
    currentSessionId,
    materializedDraftSessionId,
    draftOpen,
    isDesktopExpandedInput,
    useCompactDraftLayout,
    clearMaterializedDraftSession,
    working,
}: {
    currentSessionId: string | null;
    materializedDraftSessionId: string | null;
    draftOpen: boolean;
    isDesktopExpandedInput: boolean;
    useCompactDraftLayout: boolean;
    clearMaterializedDraftSession: (sessionId: string) => void;
    working: boolean;
}) => {
    const composerSlotRef = React.useRef<HTMLDivElement | null>(null);
    const [composerSlotNode, setComposerSlotNode] = React.useState<HTMLDivElement | null>(null);
    const attachComposerSlot = React.useCallback((node: HTMLDivElement | null) => {
        composerSlotRef.current = node;
        setComposerSlotNode(node);
    }, []);
    const previousComposerRectRef = React.useRef<DOMRect | null>(null);
    const previousDraftOpenRef = React.useRef(draftOpen);
    const previousDraftLayoutVisibleRef = React.useRef(draftOpen);
    const [draftExitAnimating, setDraftExitAnimating] = React.useState(false);
    const shouldAnimateDraftTransition = Boolean(
        currentSessionId && materializedDraftSessionId === currentSessionId,
    );
    const draftPresentationExiting = draftExitAnimating
        || (previousDraftOpenRef.current && !draftOpen && shouldAnimateDraftTransition);
    const draftLayoutVisible = draftOpen || draftPresentationExiting;
    const floatingComposer = !draftLayoutVisible && !isDesktopExpandedInput;
    const workingRef = React.useRef(working);
    workingRef.current = working;
    const publishSlotRef = React.useRef<(() => void) | null>(null);
    React.useLayoutEffect(() => {
        const slot = composerSlotNode;
        const column = slot?.parentElement;
        if (!floatingComposer || !slot || !column || !globalThis.ResizeObserver) return;
        let cachedHeight: number | null = null;
        let cachedPersistentHeight = 0;
        const measurePersistentHeight = () => {
            const node = slot.querySelector<HTMLElement>('[data-composer-persistent-rows]');
            return node ? Math.round(node.getBoundingClientRect().height) : 0;
        };
        const standingBuddies = () => [...slot.querySelectorAll<HTMLElement>('[data-buddies-stand]')];
        const isOverTranscript = (node: HTMLElement) => !node.querySelector('[data-agent-buddies="beside"]');
        const measureBuddiesHeight = () => Math.round(Math.max(0, ...standingBuddies()
            .filter(isOverTranscript)
            .map((node) => node.getBoundingClientRect().height)));
        const applyHeight = (height: number, persistentHeight: number) => {
            cachedHeight = height;
            cachedPersistentHeight = persistentHeight;
            const transient = slot.style.height !== '' || slot.querySelector('[data-composer-transient]') !== null;
            const { tailInset } = recordComposerSlotHeight(column, height, !transient, persistentHeight, measureBuddiesHeight());
            publishComposerInsets(column, { inset: height, tailInset: workingTailInset(column, tailInset, height, workingRef.current) });
        };
        const measureAndApply = () => {
            applyHeight(Math.round(slot.getBoundingClientRect().height), measurePersistentHeight());
        };
        publishSlotRef.current = () => {
            if (cachedHeight !== null) applyHeight(cachedHeight, cachedPersistentHeight);
            else measureAndApply();
        };
        const observer = new ResizeObserver((entries) => {
            const entry = entries[entries.length - 1];
            const boxHeight = entry?.borderBoxSize?.[0]?.blockSize;
            applyHeight(Math.round(boxHeight !== undefined ? boxHeight : slot.getBoundingClientRect().height), measurePersistentHeight());
        });
        const buddiesObserver = new ResizeObserver(() => publishSlotRef.current?.());
        const watchBuddies = () => {
            buddiesObserver.disconnect();
            for (const node of standingBuddies()) buddiesObserver.observe(node);
        };
        const riders = slot.querySelector('[data-composer-riders]');
        const ridersObserver = new MutationObserver(() => {
            watchBuddies();
            publishSlotRef.current?.();
        });
        if (riders) ridersObserver.observe(riders, { childList: true });
        observer.observe(slot);
        watchBuddies();
        measureAndApply();
        return () => {
            publishSlotRef.current = null;
            ridersObserver.disconnect();
            buddiesObserver.disconnect();
            observer.disconnect();
            forgetComposerSlot(column);
            withdrawComposerInsets(column);
        };
    }, [composerSlotNode, floatingComposer]);
    useComposerWorkingReserve(composerSlotNode?.parentElement ?? null, working, publishSlotRef);

    React.useLayoutEffect(() => {
        if (draftOpen) {
            setDraftExitAnimating(false);
            return;
        }
        if (!previousDraftOpenRef.current || !shouldAnimateDraftTransition) return;

        setDraftExitAnimating(true);
        const timeoutId = window.setTimeout(() => setDraftExitAnimating(false), DRAFT_EXIT_DURATION_MS);
        return () => window.clearTimeout(timeoutId);
    }, [draftOpen, shouldAnimateDraftTransition]);

    React.useLayoutEffect(() => {
        previousDraftOpenRef.current = draftOpen;
    }, [draftOpen]);

    React.useLayoutEffect(() => {
        const composerSlot = composerSlotRef.current;
        if (!composerSlot || (!draftLayoutVisible && !previousDraftLayoutVisibleRef.current)) return;

        const composerEditor = composerSlot.querySelector('[data-testid="chat-input"]');
        const currentRect = composerEditor?.getBoundingClientRect() ?? composerSlot.getBoundingClientRect();
        const previousRect = previousComposerRectRef.current;
        const leftDraftLayout = previousDraftLayoutVisibleRef.current
            && !draftLayoutVisible
            && Boolean(currentSessionId);
        const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

        const shouldMoveComposer = leftDraftLayout && shouldAnimateDraftTransition;
        if (shouldMoveComposer && previousRect && !reduceMotion && !useCompactDraftLayout && !isDesktopExpandedInput) {
            const deltaX = previousRect.left - currentRect.left;
            const deltaY = previousRect.top - currentRect.top;
            composerSlot.animate(
                [
                    { transform: `translate(${deltaX}px, ${deltaY}px)` },
                    { transform: 'translate(0, 0)' },
                ],
                { duration: COMPOSER_MOVE_DURATION_MS, easing: readMotionVariable('--oc-ease-out') || 'ease-out' },
            );
        }
        previousComposerRectRef.current = currentRect;
        previousDraftLayoutVisibleRef.current = draftLayoutVisible;
        if (leftDraftLayout && currentSessionId) {
            clearMaterializedDraftSession(currentSessionId);
        }
    }, [
        clearMaterializedDraftSession,
        currentSessionId,
        draftLayoutVisible,
        isDesktopExpandedInput,
        shouldAnimateDraftTransition,
        useCompactDraftLayout,
    ]);

    return { attachComposerSlot, draftPresentationExiting, draftLayoutVisible, floatingComposer };
};
