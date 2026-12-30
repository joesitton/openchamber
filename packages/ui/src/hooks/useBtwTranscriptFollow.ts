import React from 'react';

import type { TimelineListHandle } from '@/hooks/useChatTimelineScroll';
import { isFollowReleaseKey, nestedScrollableConsumesWheelUp, onFrameScroll, onRowExpand } from '@/components/chat/lib/scroll/timelineScrollIntent';

const AT_END_PX = 2;

type BtwTranscriptFollow = {
    readonly scroller: HTMLElement | null;
    readonly endPinningReleased: boolean;
    readonly registerList: (list: TimelineListHandle | null) => void;
    readonly onTimelineDataChange: () => void;
    readonly resume: () => void;
};

export const useBtwTranscriptFollow = (): BtwTranscriptFollow => {
    const listRef = React.useRef<TimelineListHandle | null>(null);
    const followingRef = React.useRef(true);
    const [endPinningReleased, setEndPinningReleased] = React.useState(false);
    const [scroller, setScroller] = React.useState<HTMLElement | null>(null);
    const lastTopRef = React.useRef(0);
    const lastHeightRef = React.useRef(0);
    const readerGoesUpRef = React.useRef(false);

    const goToEnd = React.useCallback(() => {
        const list = listRef.current;
        void list?.scrollToEnd({ animated: false });
        const node = list?.getScrollableNode();
        if (!node) return;
        lastTopRef.current = node.scrollTop;
        lastHeightRef.current = node.scrollHeight;
    }, []);

    const follow = React.useCallback(() => {
        const list = listRef.current;
        if (!followingRef.current || !list) return;
        const state = list.getState();
        if (state.contentLength - state.scroll - state.scrollLength > AT_END_PX) goToEnd();
    }, [goToEnd]);

    const setFollowing = React.useCallback((next: boolean) => {
        if (followingRef.current === next) return;
        followingRef.current = next;
        if (next) listRef.current?.resumeEnd?.();
        else listRef.current?.releaseEnd?.();
        setEndPinningReleased(!next);
    }, []);

    const registerList = React.useCallback((list: TimelineListHandle | null) => {
        listRef.current = list;
        setScroller(list?.getScrollableNode() ?? null);
        follow();
    }, [follow]);

    React.useEffect(() => {
        if (!scroller) return;
        const stopTotalSize = listRef.current?.getState().listen?.('totalSize', follow);
        lastTopRef.current = scroller.scrollTop;
        const handleScroll = () => {
            const top = scroller.scrollTop;
            const height = scroller.scrollHeight;
            const contentShrank = height < lastHeightRef.current;
            const movedUp = top < lastTopRef.current - 0.5;
            lastTopRef.current = top;
            lastHeightRef.current = height;
            if (height - top - scroller.clientHeight <= AT_END_PX) {
                if (!movedUp) readerGoesUpRef.current = false;
                setFollowing(true);
            } else if (movedUp && (!contentShrank || readerGoesUpRef.current)) setFollowing(false);
            else if (movedUp && followingRef.current) goToEnd();
        };
        const goesUp = () => { if (scroller.scrollTop > 0) readerGoesUpRef.current = true; };
        const handleWheel = (event: WheelEvent) => {
            if (event.deltaY < 0 && !nestedScrollableConsumesWheelUp(scroller, event.target)) goesUp();
        };
        const handleKeyDown = (event: KeyboardEvent) => { if (isFollowReleaseKey(event)) goesUp(); };
        let touchY: number | null = null;
        const handleTouch = (event: TouchEvent) => {
            const y = event.touches[0]?.clientY ?? null;
            if (event.type === 'touchmove' && y !== null && touchY !== null && y > touchY) goesUp();
            touchY = y;
        };
        const stopFrameScroll = onFrameScroll(scroller, (direction) => { if (direction === 'up') goesUp(); });
        const stopRowExpand = onRowExpand(scroller, () => {
            if (scroller.scrollHeight > scroller.clientHeight + AT_END_PX) setFollowing(false);
        });
        scroller.addEventListener('scroll', handleScroll, { passive: true });
        scroller.addEventListener('wheel', handleWheel, { passive: true });
        scroller.addEventListener('keydown', handleKeyDown);
        scroller.addEventListener('touchstart', handleTouch, { passive: true });
        scroller.addEventListener('touchmove', handleTouch, { passive: true });
        follow();
        return () => {
            stopTotalSize?.();
            stopRowExpand();
            stopFrameScroll();
            scroller.removeEventListener('scroll', handleScroll);
            scroller.removeEventListener('wheel', handleWheel);
            scroller.removeEventListener('keydown', handleKeyDown);
            scroller.removeEventListener('touchstart', handleTouch);
            scroller.removeEventListener('touchmove', handleTouch);
        };
    }, [follow, goToEnd, scroller, setFollowing]);

    const resume = React.useCallback(() => {
        readerGoesUpRef.current = false;
        setFollowing(true);
        follow();
    }, [follow, setFollowing]);

    return { scroller, endPinningReleased, registerList, onTimelineDataChange: follow, resume };
};
