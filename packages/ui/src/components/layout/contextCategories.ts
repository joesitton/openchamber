import type { IconName } from '@/components/icon/icons';
import type { I18nKey } from '@/lib/i18n';
import type { ContextCategoryId } from '@/lib/opencode/session-context-report';

type CategoryLook = {
  labelKey: I18nKey;
  icon: IconName;
  color: string;
  group: 'session' | 'setup';
};

const hue = (degrees: number) => `oklch(from var(--chart-1) l c ${degrees})`;
const MUTED = 'var(--muted-foreground)';

export const CONTEXT_CATEGORIES: Record<ContextCategoryId, CategoryLook> = {
  files: { labelKey: 'contextComposition.category.files', icon: 'file-text', color: hue(230), group: 'session' },
  shell: { labelKey: 'contextComposition.category.shell', icon: 'terminal-box', color: hue(145), group: 'session' },
  codemode: { labelKey: 'contextComposition.category.codeMode', icon: 'code', color: hue(265), group: 'session' },
  agents: { labelKey: 'chat.workStatus.section.subagents', icon: 'node-tree', color: hue(190), group: 'session' },
  media: { labelKey: 'contextComposition.category.media', icon: 'image', color: hue(120), group: 'session' },
  chat: { labelKey: 'contextSidebar.stats.messages', icon: 'message-2', color: 'var(--foreground)', group: 'session' },
  reasoning: { labelKey: 'contextComposition.category.thinking', icon: 'brain', color: hue(55), group: 'session' },
  reply: { labelKey: 'contextComposition.category.lastReply', icon: 'chat-1', color: 'var(--foreground)', group: 'session' },
  compaction: { labelKey: 'contextComposition.category.compaction', icon: 'archive', color: hue(325), group: 'session' },
  notices: { labelKey: 'contextComposition.category.notices', icon: 'information', color: MUTED, group: 'session' },
  cm_catalog: { labelKey: 'contextComposition.category.tools', icon: 'list-unordered', color: hue(300), group: 'setup' },
  baseline: { labelKey: 'contextComposition.category.system', icon: 'equalizer-2', color: MUTED, group: 'setup' },
  agents_global: { labelKey: 'contextComposition.category.agentsGlobal', icon: 'global', color: hue(75), group: 'setup' },
  agents_local: { labelKey: 'contextComposition.category.agentsProject', icon: 'folder', color: hue(100), group: 'setup' },
  skills: { labelKey: 'contextComposition.category.skills', icon: 'book-open', color: hue(350), group: 'setup' },
  mcp: { labelKey: 'contextComposition.category.mcp', icon: 'plug', color: hue(170), group: 'setup' },
  unattributed: { labelKey: 'contextComposition.category.unattributed', icon: 'more', color: MUTED, group: 'setup' },
};
