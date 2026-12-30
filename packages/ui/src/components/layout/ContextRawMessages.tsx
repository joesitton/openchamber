import React from 'react';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import { HighlightedCode } from '@/components/code/HighlightedCode';
import { Icon } from '@/components/icon/Icon';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { copyTextToClipboard } from '@/lib/clipboard';
import { useI18n } from '@/lib/i18n';
import { cancelWhenLayoutSettled, isLayoutAnimating, runWhenLayoutSettled } from '@/lib/layoutAnimation';
import { shownRowsOf } from '@/lib/measure-shown-row';
import type { Message, Part } from '@/lib/opencode/model';
import { cn } from '@/lib/utils';
import { useUIStore, type TimeFormatPreference } from '@/stores/useUIStore';
import { useSessionMessageRecords } from '@/sync/sync-context';
import { formatNumber } from './contextFormat';
import { derivePartsLabel, deriveUserSnippet, formatAssistantTokens, formatMessagePreviewTime } from './rawMessagePreview';

type SessionMessage = { info: Message; parts: Part[] };

type RawMessageRowProps = {
  message: SessionMessage;
  isExpanded: boolean;
  isCopied: boolean;
  timeFormatPreference: TimeFormatPreference;
  onToggle: (messageId: string) => void;
  onCopy: (messageId: string, value: string) => void;
};

const RawMessageRow = React.memo(function RawMessageRow({
  message,
  isExpanded,
  isCopied,
  timeFormatPreference,
  onToggle,
  onCopy,
}: RawMessageRowProps) {
  const { t } = useI18n();
  const { info } = message;
  const isAssistant = info.role === 'assistant';
  const isUser = info.role === 'user';
  const partsLabel = derivePartsLabel(message.parts);
  const userSnippet = isUser ? deriveUserSnippet(message.parts) : '';
  const previewTime = formatMessagePreviewTime(info.time?.created ?? null, timeFormatPreference);
  const assistantMiddle = info.role === 'assistant'
    ? formatAssistantTokens(info.tokens?.input ?? 0, info.tokens?.output ?? 0, formatNumber)
    : '';
  const otherLabel = partsLabel ? `${info.role}: ${partsLabel}` : info.role;

  const jsonValue = isExpanded
    ? JSON.stringify({ info: message.info, parts: message.parts }, null, 2)
    : '';

  return (
    <div className={cn('oc-tile overflow-hidden rounded-xl', !isExpanded && 'oc-tile-hover')}>
      <button
        type="button"
        className="oc-control-focus w-full rounded-xl px-3 py-1.5 text-start"
        aria-expanded={isExpanded}
        onClick={() => onToggle(message.info.id)}
      >
        <div
          className="grid items-center gap-x-2 whitespace-nowrap typography-micro"
          style={{ gridTemplateColumns: isAssistant ? 'minmax(0, 1fr) 7.5rem max-content' : 'minmax(0, 1fr) max-content' }}
        >
          {isUser ? (
            <span className="min-w-0 truncate text-muted-foreground">
              <span className="typography-ui-label text-foreground">user:</span>{' '}
              {userSnippet}
            </span>
          ) : (
            <>
              <span className="min-w-0 truncate text-muted-foreground">
                {isAssistant ? partsLabel || '—' : otherLabel}
              </span>
              {isAssistant && (
                <span className="text-end text-muted-foreground tabular-nums">
                  {assistantMiddle}
                </span>
              )}
            </>
          )}
          <span className="text-end text-muted-foreground">{previewTime}</span>
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-[var(--surface-subtle)] p-0">
          <ScrollableOverlay outerClassName="max-h-[26rem] bg-[var(--surface-background)]" className="group relative" disableHorizontal>
            <div className="absolute top-1 inset-e-2 z-10 opacity-0 transition-opacity has-[:focus-visible]:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                    onClick={(event) => {
                      event.stopPropagation();
                      onCopy(message.info.id, jsonValue);
                    }}
                    aria-label={isCopied ? t('contextSidebar.actions.copied') : t('contextSidebar.actions.copyJson')}
                  >
                    {isCopied ? <Icon name="check" className="size-3.5" /> : <Icon name="file-copy" className="size-3.5" />}
                  </button>
                </TooltipTrigger>
                <TooltipContent sideOffset={6}>{isCopied ? t('contextSidebar.actions.copied') : t('contextSidebar.actions.copyJson')}</TooltipContent>
              </Tooltip>
            </div>
            <HighlightedCode
              language="json"
              code={jsonValue}
              style={{
                margin: 0,
                padding: '0.75rem',
                background: 'transparent',
                fontSize: 'var(--text-micro)',
                lineHeight: '1.35',
              }}
            />
          </ScrollableOverlay>
        </div>
      )}
    </div>
  );
});

type Props = {
  sessionId: string;
  directory: string | undefined;
  visible: boolean;
  scrollElement: HTMLElement | null;
  contentElement: HTMLElement | null;
};

export function ContextRawMessages({ sessionId, directory, visible, scrollElement, contentElement }: Props) {
  const timeFormatPreference = useUIStore((state) => state.timeFormatPreference);
  const messages = useSessionMessageRecords(sessionId, directory, { enabled: visible });
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const copyResetTimeoutRef = React.useRef<number | null>(null);
  const [margin, setMargin] = React.useState(0);
  const [focused, setFocused] = React.useState<string | null>(null);

  React.useEffect(() => () => {
    if (copyResetTimeoutRef.current !== null) window.clearTimeout(copyResetTimeoutRef.current);
  }, []);

  const handleToggle = React.useCallback((messageId: string) => {
    setExpanded((prev) => ({ ...prev, [messageId]: !(prev[messageId] === true) }));
  }, []);

  const handleCopy = React.useCallback(async (messageId: string, value: string) => {
    const result = await copyTextToClipboard(value);
    if (!result.ok) {
      setCopiedId(null);
      return;
    }
    setCopiedId(messageId);
    if (copyResetTimeoutRef.current !== null) window.clearTimeout(copyResetTimeoutRef.current);
    copyResetTimeoutRef.current = window.setTimeout(() => {
      setCopiedId((prev) => (prev === messageId ? null : prev));
      copyResetTimeoutRef.current = null;
    }, 2000);
  }, []);

  const rows = React.useMemo(() => [...messages].reverse(), [messages]);
  const getItemKey = React.useCallback((index: number) => rows[index].info.id, [rows]);
  const pinned = React.useMemo(() => rows.flatMap(({ info }, index) => (
    expanded[info.id] || focused === info.id ? [index] : []
  )), [expanded, focused, rows]);
  const rangeExtractor = React.useCallback((range: Parameters<typeof defaultRangeExtractor>[0]) => {
    const indexes = defaultRangeExtractor(range);
    if (!pinned.length) return indexes;
    return [...new Set([...indexes, ...pinned])].sort((a, b) => a - b);
  }, [pinned]);
  const windowed = rows.length > 24;
  const measureList = React.useCallback((node: HTMLDivElement | null) => {
    if (!node || !contentElement || !scrollElement) return;
    const runUpdate = () => {
      if (!scrollElement.clientHeight) return;
      setMargin(node.getBoundingClientRect().top - scrollElement.getBoundingClientRect().top + scrollElement.scrollTop);
    };
    const update = () => {
      if (isLayoutAnimating()) {
        runWhenLayoutSettled(runUpdate);
        return;
      }
      runUpdate();
    };
    const observer = new ResizeObserver(update);
    observer.observe(contentElement);
    observer.observe(scrollElement);
    update();
    return () => {
      cancelWhenLayoutSettled(runUpdate);
      observer.disconnect();
    };
  }, [contentElement, scrollElement]);
  const virtualizer = useVirtualizer<HTMLElement, HTMLDivElement>({
    enabled: windowed && scrollElement !== null,
    count: rows.length,
    getScrollElement: () => scrollElement,
    getItemKey,
    ...shownRowsOf(34),
    scrollMargin: margin,
    overscan: 8,
    rangeExtractor,
  });
  const row = (message: SessionMessage) => (
    <RawMessageRow
      key={message.info.id}
      message={message}
      isExpanded={expanded[message.info.id] === true}
      isCopied={copiedId === message.info.id}
      timeFormatPreference={timeFormatPreference}
      onToggle={handleToggle}
      onCopy={handleCopy}
    />
  );
  if (!windowed) return <div className="mt-1.5 space-y-1">{rows.map(row)}</div>;
  return (
    <div ref={measureList} className="relative mt-1.5 [overflow-anchor:none]" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map(({ index, start, key }) => (
        <div
          key={key}
          data-index={index}
          ref={expanded[rows[index].info.id] ? virtualizer.measureElement : undefined}
          className={cn('absolute inset-x-0 top-0', index < rows.length - 1 && 'pb-1')}
          style={{ transform: `translateY(${start - margin}px)` }}
          onFocus={() => setFocused(rows[index].info.id)}
          onBlur={() => setFocused(null)}
        >
          {row(rows[index])}
        </div>
      ))}
    </div>
  );
}
