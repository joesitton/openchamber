import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { readableReplyText } from '@/components/chat/uiBlocks/replyBlocks';
import { reportPreview } from '@/components/chat/work-status/subagentActivity';
import { isInvisibleText } from '@/lib/invisibleText';
import { assistantErrorNotice, STOPPED_TURN_MESSAGE } from './assistantError';

const plainText = (markdown: string): string => reportPreview(markdown.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1'));

export const lastReply = (turn: readonly ChatMessageEntry[]) => {
  let error = '';
  for (const { info, parts } of [...turn].reverse()) {
    if (info.role !== 'assistant') continue;
    error ||= assistantErrorNotice(info)?.text ?? '';
    const written = parts.flatMap((part) => (part.type === 'text' && !isInvisibleText(part.text) ? [part.text] : [])).join('\n\n');
    const text = plainText(readableReplyText(written));
    if (text) return { text, isError: false };
  }
  return { text: error, isError: error !== '' && error !== STOPPED_TURN_MESSAGE };
};
