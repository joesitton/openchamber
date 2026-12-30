import React from 'react';
import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatViewOptions, ChatViewOptionsSource } from '@/components/chat/chatViewOptions';
import { createDeferredSafeJSONStorage } from './utils/safeStorage';

export type HomeLevel = 'overview' | 'cards';
export const RECENT_HOURS = [2, 8, 24, 168] as const;
export type RecentHours = (typeof RECENT_HOURS)[number];

export const HOME_CHAT_VIEW: ChatViewOptions = {
  keepStepNotes: false,
  expandAllSteps: false,
  showReasoningTraces: false,
  openEditsWhileWorking: 'off',
  stickyUserHeader: true,
};

const MAX_CHAT_VIEWS = 100;
const MAX_SENT = 20;

type HomeChoices = {
  level: HomeLevel;
  recentHours: RecentHours;
  chatViews: Readonly<Record<string, ChatViewOptions>>;
};

type HomeViewStore = HomeChoices & {
  sentAt: ReadonlyMap<string, number>;
  markSent: (sessionId: string, at: number) => void;
  setLevel: (level: HomeLevel) => void;
  setRecentHours: (recentHours: RecentHours) => void;
  changeChatView: (sessionId: string, change: Partial<ChatViewOptions>) => void;
};

const DEFAULTS: HomeChoices = { level: 'overview', recentHours: 2, chatViews: {} };

const savedChatView = z.object({
  keepStepNotes: z.boolean().catch(HOME_CHAT_VIEW.keepStepNotes),
  expandAllSteps: z.boolean().catch(HOME_CHAT_VIEW.expandAllSteps),
  showReasoningTraces: z.boolean().catch(HOME_CHAT_VIEW.showReasoningTraces),
  openEditsWhileWorking: z.enum(['off', 'auto', 'always']).catch(HOME_CHAT_VIEW.openEditsWhileWorking),
  stickyUserHeader: z.boolean().catch(HOME_CHAT_VIEW.stickyUserHeader),
}).catch(HOME_CHAT_VIEW);

const savedChoices = z.object({
  level: z.enum(['overview', 'cards']).catch(DEFAULTS.level),
  recentHours: z.union([z.literal(2), z.literal(8), z.literal(24), z.literal(168)]).catch(DEFAULTS.recentHours),
  chatViews: z.record(z.string(), savedChatView).catch({}),
}).catch(DEFAULTS);

export const useHomeViewStore = create<HomeViewStore>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      sentAt: new Map(),
      markSent: (sessionId, at) => set(({ sentAt }) => ({ sentAt: new Map([...sentAt, [sessionId, at] as const].slice(-MAX_SENT)) })),
      setLevel: (level) => set({ level }),
      setRecentHours: (recentHours) => set({ recentHours }),
      changeChatView: (sessionId, change) => set(({ chatViews: { [sessionId]: before = HOME_CHAT_VIEW, ...others } }) => ({
        chatViews: Object.fromEntries([...Object.entries(others), [sessionId, { ...before, ...change }] as const].slice(-MAX_CHAT_VIEWS)),
      })),
    }),
    {
      name: 'home-view',
      version: 1,
      storage: createDeferredSafeJSONStorage(),
      partialize: ({ level, recentHours, chatViews }): HomeChoices => ({ level, recentHours, chatViews }),
      merge: (saved, current) => ({ ...current, ...savedChoices.parse(saved) }),
    },
  ),
);

const chatViewIn = ({ chatViews }: HomeChoices, sessionId: string): ChatViewOptions => chatViews[sessionId] ?? HOME_CHAT_VIEW;

export const useHomeChatView = (sessionId: string): ChatViewOptions => useHomeViewStore((state) => chatViewIn(state, sessionId));

export const useHomeChatViewSource = (sessionId: string): ChatViewOptionsSource => React.useMemo(() => ({
  getState: () => chatViewIn(useHomeViewStore.getState(), sessionId),
  getInitialState: () => chatViewIn(useHomeViewStore.getInitialState(), sessionId),
  subscribe: (listener) => useHomeViewStore.subscribe((state, previous) => {
    const next = chatViewIn(state, sessionId);
    const before = chatViewIn(previous, sessionId);
    if (next !== before) listener(next, before);
  }),
}), [sessionId]);
