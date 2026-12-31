import { expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import { installDom } from '@/components/chat/engine/native/testing/dom';

test('jumping down and moving work to the background are separate buttons in one centred group', async () => {
    const dom = installDom(() => new Promise<Response>(() => {}));
    const { I18nProvider } = await import('@/lib/i18n');
    const { CentredChatButtons } = await import('./CentredChatButtons');
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const pressed: string[] = [];
    const draw = (props: { scrolledUp: boolean; movable: boolean }) => act(async () => root.render(
        <I18nProvider>
            <CentredChatButtons
                canJump={props.scrolledUp}
                onJump={() => pressed.push('jump')}
                onBackground={props.movable ? () => pressed.push('background') : undefined}
            />
        </I18nProvider>,
    ));
    const buttons = () => [...host.querySelectorAll('button')];
    const usable = () => buttons().filter((button) => button.closest('[inert]') === null);
    const press = async () => {
        pressed.length = 0;
        for (const button of usable()) await act(async () => button.click());
        return [...pressed];
    };
    try {
        await draw({ scrolledUp: true, movable: false });
        expect(await press()).toEqual(['jump']);

        await draw({ scrolledUp: true, movable: true });
        expect(await press()).toEqual(['jump', 'background']);

        await draw({ scrolledUp: false, movable: true });
        expect(await press()).toEqual(['background']);
        expect(buttons().length).toBe(1);

        await draw({ scrolledUp: false, movable: false });
        expect(await press()).toEqual([]);
    } finally {
        await act(async () => root.unmount());
        await dom.restore();
    }
});
