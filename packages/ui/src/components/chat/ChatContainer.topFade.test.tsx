import { afterAll, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createStore } from 'zustand';

import { installDom } from '@/components/chat/engine/native/testing/dom';

const directory = '/repo';
const sessionID = 'ses_fade';
const dom = installDom(() => new Promise<Response>(() => {}));
const { ParityProviders } = await import('@/components/chat/engine/native/testing/ParityProviders');
const { ChatContainer } = await import('./ChatContainer');
const { ChatViewOptionsContext } = await import('./chatViewOptions');
const { useProjectsStore } = await import('@/stores/useProjectsStore');
const { useUIStore } = await import('@/stores/useUIStore');
const { useSessionUIStore } = await import('@/sync/session-ui-store');
const { getSyncChildStores } = await import('@/sync/sync-refs');
afterAll(() => dom.restore());

test('the top fade is off only where the chat shown keeps the user message at the top', async () => {
    const { keepStepNotes, expandAllSteps, showReasoningTraces, openEditsWhileWorking } = useUIStore.getState();
    const view = createStore(() => ({ keepStepNotes, expandAllSteps, showReasoningTraces, openEditsWhileWorking, stickyUserHeader: true }));
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const draw = (source: typeof view | null) => act(async () => root.render(
        <ParityProviders sessionId={sessionID} directory={directory}>
            <ChatViewOptionsContext.Provider value={source}><ChatContainer readOnly autoOpenDraft={false} /></ChatViewOptionsContext.Provider>
        </ParityProviders>,
    ));
    const fades = () => host.querySelectorAll('.chat-scroll-fade--top').length;
    useProjectsStore.setState({ projects: [{ id: 'repo', path: directory }] });
    useSessionUIStore.setState({ currentSessionId: sessionID, currentSessionDirectory: directory });
    useUIStore.setState({ stickyUserHeader: false });
    await draw(null);
    await act(async () => getSyncChildStores().ensureChild(directory, { bootstrap: false }).setState({
        session: [{
            id: sessionID, directory, projectID: 'repo', title: 'Fade', time: { created: 1, updated: 1 },
            cost: 0, tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
        }],
        message: { [sessionID]: [{ id: 'msg_1', sessionID, role: 'user', time: { created: 1 } }] },
        part: { msg_1: [{ id: 'prt_1', sessionID, messageID: 'msg_1', type: 'text', text: 'Run it.' }] },
    }));
    expect(fades()).toBe(1);

    await draw(view);
    expect(fades()).toBe(0);

    await act(async () => view.setState({ stickyUserHeader: false }));
    expect(fades()).toBe(1);
    await act(async () => root.unmount());
});
