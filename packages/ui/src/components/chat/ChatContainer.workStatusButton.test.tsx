import { afterAll, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import { installDom } from '@/components/chat/engine/native/testing/dom';

const directory = '/repo';
const sessionID = 'ses_main';

const dom = installDom(() => new Promise<Response>(() => {}));
afterAll(() => dom.restore());

type Shown = { draftOpen?: boolean; pinned?: boolean; mini?: boolean };

const toggles = async ({ draftOpen = false, pinned = false, mini = false }: Shown): Promise<number> => {
    const { ParityProviders } = await import('@/components/chat/engine/native/testing/ParityProviders');
    const { ChatContainer } = await import('./ChatContainer');
    const { ChatSurfaceProvider } = await import('./ChatSurfaceContext');
    const { TooltipProvider } = await import('@/components/ui/tooltip');
    const { RuntimeAPIContext } = await import('@/contexts/runtimeAPIContext');
    const { createWebAPIs } = await import('../../../../web/src/api');
    const { useSessionUIStore } = await import('@/sync/session-ui-store');
    const { useProjectsStore } = await import('@/stores/useProjectsStore');
    const sessionBefore = useSessionUIStore.getState();
    const projectsBefore = useProjectsStore.getState();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    try {
        useProjectsStore.setState({ projects: [{ id: 'repo', path: directory }] });
        useSessionUIStore.setState((state) => ({
            currentSessionId: draftOpen ? null : sessionID,
            currentSessionDirectory: directory,
            newSessionDraft: { ...state.newSessionDraft, open: draftOpen, draftId: 1, directoryOverride: directory },
        }));
        await act(async () => root.render(
            <ParityProviders sessionId={sessionID} directory={directory}>
                <RuntimeAPIContext.Provider value={createWebAPIs()}>
                    <TooltipProvider>
                        <ChatSurfaceProvider mode={mini ? 'mini-chat' : 'default'}>
                            <ChatContainer active autoOpenDraft={false} pinnedSession={pinned ? { sessionId: sessionID, directory } : undefined} />
                        </ChatSurfaceProvider>
                    </TooltipProvider>
                </RuntimeAPIContext.Provider>
            </ParityProviders>,
        ));
        return host.querySelectorAll('[data-work-status-toggle]').length;
    } finally {
        await act(async () => root.unmount());
        useSessionUIStore.setState(sessionBefore);
        useProjectsStore.setState(projectsBefore);
        host.remove();
    }
};

test('the main chat has one Work Status button, on a session and on a new-session draft', async () => {
    expect(await toggles({})).toBe(1);
    expect(await toggles({ draftOpen: true })).toBe(1);
});

test('a side chat and the mini chat, which have no Work Status, have no button', async () => {
    expect(await toggles({ pinned: true })).toBe(0);
    expect(await toggles({ mini: true })).toBe(0);
});
