import type { IconName } from '@/components/icon/icons';
import { ACTIVE_NEEDS_SECTION_ID, ACTIVE_RECENT_SECTION_ID, ACTIVE_RUNNING_SECTION_ID, ATTENTION_FOCUS_SECTION_ID } from '@/lib/sidebarSections';
import { QUIET_PROJECTS_KEY, sidebarSectionActivityKey, type SessionSidebarActivityKey } from './sessionSidebarRowModel';

export const ACTIVITY_TITLE_KEY = {
  pages: 'sessions.sidebar.activity.pagesTitle',
  pinned: 'sessions.sidebar.activity.pinnedTitle',
  work: 'sessions.sidebar.work.title',
  chats: 'sessions.sidebar.activity.chatsTitle',
  timeline: 'sessions.sidebar.activity.projectsTitle',
} as const;

const ACTIVITY_ICONS = new Map<string, IconName>([
  ['pages', 'pages'],
  ['pinned', 'pushpin'],
  ['work', 'briefcase'],
  ['chats', 'chat-1'],
  ['timeline', 'apps'],
  [sidebarSectionActivityKey(ATTENTION_FOCUS_SECTION_ID), 'question'],
  [sidebarSectionActivityKey(ACTIVE_NEEDS_SECTION_ID), 'question'],
  [sidebarSectionActivityKey(ACTIVE_RUNNING_SECTION_ID), 'play'],
  [sidebarSectionActivityKey(ACTIVE_RECENT_SECTION_ID), 'time'],
]);

export const activityIcon = (key: SessionSidebarActivityKey): IconName => (
  ACTIVITY_ICONS.get(key) ?? ACTIVITY_ICONS.get(key.slice(key.lastIndexOf('/') + 1)) ?? 'stack'
);

export const captionIcon = (caption: string): IconName => {
  if (caption === QUIET_PROJECTS_KEY) return 'moon';
  return caption.slice(caption.lastIndexOf('/') + 1) === 'projects' ? 'apps' : 'folders';
};

export const isBuiltinActivityKey = (key: SessionSidebarActivityKey): key is keyof typeof ACTIVITY_TITLE_KEY => (
  Object.hasOwn(ACTIVITY_TITLE_KEY, key)
);
