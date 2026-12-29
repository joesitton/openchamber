import type { ChatMessageEntry } from '@/components/chat/lib/turns/types';
import { readableReplyText } from '@/components/chat/uiBlocks/replyBlocks';
import { reportPreview } from '@/components/chat/work-status/subagentActivity';
import { isInvisibleText } from '@/lib/invisibleText';
import { assistantErrorNotice, STOPPED_TURN_MESSAGE } from './assistantError';
import { formatMessageText } from './messageMarkdown';

type LastExchange = { asked: string; replied: string; failed: boolean };

const plainText = (markdown: string): string => reportPreview(markdown.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1'));

const attachmentNames = (parts: ChatMessageEntry['parts']): string => (
  parts.flatMap((part) => (part.type === 'file' ? [part.filename || part.mime] : [])).join(', ')
);

export const lastExchange = (records: readonly ChatMessageEntry[]): LastExchange => {
  let replied = '';
  let error = '';
  const exchange = (asked: string): LastExchange => (
    { asked, replied: replied || error, failed: !replied && error !== '' && error !== STOPPED_TURN_MESSAGE }
  );
  for (let index = records.length - 1; index >= 0; index -= 1) {
    const { info, parts } = records[index];
    if (info.role === 'user') return exchange(plainText(formatMessageText(parts, { user: true })) || attachmentNames(parts));
    if (info.role !== 'assistant' || replied) continue;
    error ||= assistantErrorNotice(info)?.text ?? '';
    const text = parts.flatMap((part) => (part.type === 'text' && !isInvisibleText(part.text) ? [part.text] : [])).join('\n\n');
    replied = plainText(readableReplyText(text));
  }
  return exchange('');
};
