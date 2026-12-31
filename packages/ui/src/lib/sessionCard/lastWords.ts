import { markdownToPlainText } from '@/lib/markdownText';

const FENCE = /^\s*(`{3,}|~{3,})/;
const SKIPPED_LINE = /^\s*(?:\||#{1,6}\s|(?:[-*_]\s*){3,}$)/;
const LIST_ITEM = /^\s*(?:[-*+]|\d{1,9}[.)])\s+/;

export const lastWordsOf = (markdown: string): string => {
  let fence: string | null = null;
  let current: string[] = [];
  let last: string[] = [];
  const endBlock = () => {
    if (current.length > 0) last = current;
    current = [];
  };
  for (const line of markdown.split(/\r?\n/)) {
    const mark = FENCE.exec(line)?.[1];
    if (fence) {
      if (mark?.startsWith(fence)) fence = null;
      continue;
    }
    if (mark || line.trim() === '' || SKIPPED_LINE.test(line)) {
      endBlock();
      if (mark) fence = mark;
      continue;
    }
    if (LIST_ITEM.test(line)) endBlock();
    current.push(line.replace(LIST_ITEM, ''));
  }
  endBlock();
  return markdownToPlainText(last.join('\n')).replace(/\s+/g, ' ').trim();
};
