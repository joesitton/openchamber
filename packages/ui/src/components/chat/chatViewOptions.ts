import React from 'react';
import { useStore, type StoreApi } from 'zustand';
import { useUIStore } from '@/stores/useUIStore';
import type { UIStore } from '@/stores/ui/types';

export type ChatViewOptions = Pick<UIStore, 'keepStepNotes' | 'expandAllSteps' | 'showReasoningTraces' | 'openEditsWhileWorking' | 'stickyUserHeader'>;
export type ChatViewOptionsSource = Pick<StoreApi<ChatViewOptions>, 'getState' | 'getInitialState' | 'subscribe'>;

export const ChatViewOptionsContext = React.createContext<ChatViewOptionsSource | null>(null);

export const useChatViewOptionsSource = (): ChatViewOptionsSource => React.useContext(ChatViewOptionsContext) ?? useUIStore;

export const useChatViewOption = <K extends keyof ChatViewOptions>(key: K): ChatViewOptions[K] => (
    useStore(useChatViewOptionsSource(), (state) => state[key])
);
