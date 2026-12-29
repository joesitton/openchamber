import { expect, jest, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import { installDom } from '@/components/chat/engine/native/testing/dom';

test('beside a buddy the status is only announced, except for a retry and the background button', async () => {
    const dom = installDom(() => new Promise<Response>(() => {}));
    const { I18nProvider } = await import('@/lib/i18n');
    const { ChatColumnSessionContext } = await import('./chatColumnSession');
    const { StatusRow } = await import('./StatusRow');
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const draw = (props: Partial<React.ComponentProps<typeof StatusRow>>) => act(async () => root.render(
        <I18nProvider>
            <ChatColumnSessionContext.Provider value={{ sessionId: 's1', directory: '/repo' }}>
                <StatusRow isWorking status={{ key: 'chat.agentStatus.thinking' }} {...props} />
            </ChatColumnSessionContext.Provider>
        </I18nProvider>,
    ));
    const status = () => host.querySelector('[role="status"]');
    const isSeen = (element: Element | null) => element !== null && element.closest('.sr-only') === null;
    try {
        await draw({});
        expect(isSeen(status())).toBe(true);

        await draw({ besideBuddy: true });
        expect(status()?.textContent).not.toBe('');
        expect(isSeen(status())).toBe(false);
        expect(host.querySelector('[data-oc-shimmer]')).toBeNull();

        await draw({ besideBuddy: true, onBackground: () => {} });
        expect(isSeen(status())).toBe(false);
        expect(isSeen(host.querySelector('button'))).toBe(true);

        await draw({ besideBuddy: true, retryInfo: { attempt: 2 } });
        expect(isSeen(status())).toBe(true);
    } finally {
        await act(async () => root.unmount());
        await dom.restore();
    }
});

test('the status has no timer and stops shimmering during a permission wait', async () => {
    const dom = installDom(() => new Promise<Response>(() => {}));
    const { I18nProvider } = await import('@/lib/i18n');
    const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
    const { useSessionActivityTimingStore } = await import('@/sync/session-activity-timing');
    const { ChatColumnSessionContext } = await import('./chatColumnSession');
    const { StatusRow } = await import('./StatusRow');
    const animatedBefore = useSessionDisplayStore.getState().animatedActivityIndicators;
    const timingBefore = useSessionActivityTimingStore.getState();
    jest.useFakeTimers();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const draw = async (waiting: boolean) => {
        await act(async () => root.render(
            <I18nProvider>
                <ChatColumnSessionContext.Provider value={{ sessionId: 's1', directory: '/repo' }}>
                    <StatusRow isWorking isWaitingForPermission={waiting} status={{ key: 'chat.agentStatus.thinking' }} />
                </ChatColumnSessionContext.Provider>
            </I18nProvider>,
        ));
    };
    const shimmering = () => host.querySelector('[data-oc-shimmer]') !== null;
    const timer = () => host.querySelector('.tabular-nums')?.textContent;
    try {
        useSessionDisplayStore.setState({ animatedActivityIndicators: true });
        useSessionActivityTimingStore.setState({ startedAt: new Map([['s1', Date.now() - 83_000]]), settledMs: new Map() });

        await draw(false);
        expect([shimmering(), timer()]).toEqual([true, undefined]);
        expect(host.textContent).not.toContain('1m 23s');

        await draw(true);
        expect([shimmering(), timer()]).toEqual([false, undefined]);
        await act(async () => { jest.advanceTimersByTime(5_000); });
        expect(host.querySelector('[data-waiting="true"]')).not.toBeNull();
        expect([shimmering(), timer()]).toEqual([false, undefined]);

        await draw(false);
        await act(async () => { jest.advanceTimersByTime(5_000); });
        expect(host.querySelector('[data-waiting="true"]')).toBeNull();
        expect(shimmering()).toBe(true);
        expect(timer()).toBeUndefined();
        await act(async () => { useSessionDisplayStore.setState({ animatedActivityIndicators: false }); });
        expect([shimmering(), timer()]).toEqual([false, undefined]);
    } finally {
        await act(async () => root.unmount());
        jest.useRealTimers();
        useSessionDisplayStore.setState({ animatedActivityIndicators: animatedBefore });
        useSessionActivityTimingStore.setState(timingBefore);
        await dom.restore();
    }
});
