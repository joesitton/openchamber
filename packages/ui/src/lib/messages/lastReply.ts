import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { readableReplyText } from '@/components/chat/uiBlocks/replyBlocks';
import { reportPreview } from '@/components/chat/work-status/subagentActivity';
import { isInvisibleText } from '@/lib/invisibleText';
import { assistantErrorNotice, STOPPED_TURN_MESSAGE } from './assistantError';

const plainText = (markdown: string): string => reportPreview(markdown.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1'));

const writtenText = (parts: ChatMessageEntry['parts']): string => parts.flatMap((part) => (part.type === 'text' && !isInvisibleText(part.text) ? [part.text] : [])).join('\n\n');

export const lastReplyMarkdown = (messages: readonly ChatMessageEntry[]): string => {
  for (const { info, parts } of [...messages].reverse()) {
    if (info.role === 'user') return '';
    const written = info.role === 'assistant' ? writtenText(parts).trim() : '';
    if (written) return written;
  }
  return '';
};

export const lastReply = (turn: readonly ChatMessageEntry[]) => {
  let error = '';
  for (const { info, parts } of [...turn].reverse()) {
    if (info.role !== 'assistant') continue;
    error ||= assistantErrorNotice(info)?.text ?? '';
    const text = plainText(readableReplyText(writtenText(parts)));
    if (text) return { text, isError: false };
  }
  return { text: error, isError: error !== '' && error !== STOPPED_TURN_MESSAGE };
};
