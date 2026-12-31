import React, { act } from 'react';
import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';

test('two chats that show the same turn open and close its steps together', async () => {
    const dom = new Window({ url: 'http://localhost' });
    const names = ['window', 'document', 'IS_REACT_ACT_ENVIRONMENT'] as const;
    const originals = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: dom });
    Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: dom.document });
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, writable: true, value: true });
    const { createRoot } = await import('react-dom/client');
    const { useTurnExpansion } = await import('./useTurnExpansion');

    const toggles: Record<string, () => void> = {};
    const Chat: React.FC<{ name: string }> = ({ name }) => {
        const { turnExpansion, toggleTurnActivity } = useTurnExpansion();
        toggles[name] = () => toggleTurnActivity('turn_mirrored');
        return <p data-chat={name}>{turnExpansion.get('turn_mirrored') === true ? 'open' : 'closed'}</p>;
    };
    const shown = (name: string) => document.querySelector(`[data-chat="${name}"]`)?.textContent;
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    try {
        await act(async () => root.render(<><Chat name="card" /><Chat name="opened" /></>));
        expect([shown('card'), shown('opened')]).toEqual(['closed', 'closed']);
        await act(async () => toggles.card());
        expect([shown('card'), shown('opened')]).toEqual(['open', 'open']);
        await act(async () => toggles.opened());
        expect([shown('card'), shown('opened')]).toEqual(['closed', 'closed']);
    } finally {
        await act(async () => root.unmount());
        names.forEach((name, index) => {
            const original = originals[index];
            if (original) Object.defineProperty(globalThis, name, original);
            else Reflect.deleteProperty(globalThis, name);
        });
        await dom.happyDOM.close();
    }
});
