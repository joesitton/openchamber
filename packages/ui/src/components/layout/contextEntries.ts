import { getRelativePath } from '@/components/chat/message/parts/toolRow/toolPaths';
import { toShellRow } from '@/components/chat/message/timelineNoticeToolParts';
import type { FullSessionMessage } from '@/hooks/useFullSessionMessages';
import type { ToolPart } from '@/lib/opencode/model';
import type { ContextCategoryId, ContextItem } from '@/lib/opencode/session-context-report';
import { OPENCODE_TOOLS } from '@/lib/opencode/tools';

export type ContextEntry = { id: string; label: string; tokens: number; items: ContextItem[] };
export type ContextSort = 'largest' | 'newest';

const SINGLE_FILE_TOOLS = new Set<string>([OPENCODE_TOOLS.read, OPENCODE_TOOLS.edit, OPENCODE_TOOLS.write]);

export const groupEntries = (category: ContextCategoryId, items: readonly ContextItem[]): ContextEntry[] => {
  const entries = new Map<string, ContextEntry>();
  for (const item of items) {
    const key = category === 'files' && item.toolName && SINGLE_FILE_TOOLS.has(item.toolName) ? `path:${item.label}` : `item:${item.id}`;
    const entry = entries.get(key);
    if (!entry) entries.set(key, { id: key, label: item.label, tokens: item.tokens, items: [item] });
    else entries.set(key, { ...entry, tokens: entry.tokens + item.tokens, items: [...entry.items, item] });
  }
  return [...entries.values()];
};

export const hasMessage = (entry: ContextEntry): boolean => entry.items.some((item) => item.messageID);

const newestMessage = (entry: ContextEntry): string => (
  entry.items.reduce((newest, { messageID = '' }) => (messageID > newest ? messageID : newest), '')
);

export const sortEntries = (entries: readonly ContextEntry[], sort: ContextSort): ContextEntry[] => (
  [...entries].sort((a, b) => {
    const [first, second] = [newestMessage(a), newestMessage(b)];
    if (sort === 'newest' && first !== second) return first < second ? 1 : -1;
    return b.tokens - a.tokens;
  })
);

export const splitPath = (path: string, directory: string) => {
  const relative = getRelativePath(path, directory);
  const slash = relative.lastIndexOf('/');
  return { name: relative.slice(slash + 1), folder: relative.slice(0, Math.max(0, slash)) };
};

export type ContextContent = { kind: 'tool'; part: ToolPart } | { kind: 'markdown' | 'text'; text: string };

const LABEL_LENGTH = 56;
const labelOf = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, LABEL_LENGTH);

export const contentOf = (item: ContextItem, { info, parts }: FullSessionMessage): ContextContent | null => {
  if (item.callID) {
    const part = parts.find((entry): entry is ToolPart => entry.type === 'tool' && entry.callID === item.callID);
    return part ? { kind: 'tool', part } : null;
  }
  switch (info.role) {
    case 'user':
    case 'assistant':
      for (const part of parts) {
        if ((part.type === 'text' || part.type === 'reasoning') && labelOf(part.text) === item.label) {
          return { kind: info.role === 'user' ? 'text' : 'markdown', text: part.text };
        }
      }
      return null;
    case 'shell':
      return { kind: 'tool', part: toShellRow(info).part };
    case 'compaction':
      return { kind: 'markdown', text: info.summary };
    case 'synthetic':
    case 'system':
    case 'skill':
      return { kind: 'text', text: info.text };
    default:
      return null;
  }
};
