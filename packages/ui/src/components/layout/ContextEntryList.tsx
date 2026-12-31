import React from 'react';
import { ToolExpandedContent } from '@/components/chat/message/parts/toolRow/ToolExpandedContent';
import { ToolPartErrorBoundary } from '@/components/chat/message/parts/toolRow/ToolPartErrorBoundary';
import { ToolScrollableSection } from '@/components/chat/message/parts/toolRow/ToolScrollableSection';
import { ShellCallLabel } from '@/components/chat/message/parts/toolRow/ShellCallLabel';
import { toolDisplayName } from '@/components/chat/message/parts/toolRow/toolDescriptions';
import { TOOL_COMMAND_CLASS, TOOL_ROW_DESCRIPTION_CLASS } from '@/components/chat/message/parts/toolRow/toolRowStyles';
import { useToolRowOpenActions } from '@/components/chat/message/parts/toolRow/useToolRowOpenActions';
import { BlockBody } from '@/components/chat/message/parts/BlockLine';
import { getToolOutput } from '@/components/chat/message/parts/toolOutput';
import { QuietAction } from '@/components/chat/message/parts/ToolResultParts';
import { SimpleMarkdownRenderer } from '@/components/chat/MarkdownRenderer';
import { useCopyConfirmation } from '@/components/chat/useCopyConfirmation';
import { Icon } from '@/components/icon/Icon';
import { FileTypeIcon } from '@/components/icons/FileTypeIcon';
import { SortableTabsStrip } from '@/components/ui/sortable-tabs-strip';
import { useFullSessionMessages } from '@/hooks/useFullSessionMessages';
import { copyTextToClipboard } from '@/lib/clipboard';
import { useI18n } from '@/lib/i18n';
import { shellTitleFromCallInput } from '@/lib/opencode/background-shell';
import type { ToolPart } from '@/lib/opencode/model';
import { isShellTool, isSubagentTool, normalizeToolName } from '@/lib/opencode/tools';
import type { ContextCategoryId, ContextItem } from '@/lib/opencode/session-context-report';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionPartsForMessages } from '@/sync/sync-context';
import type { ContextRow } from './contextComposition';
import { contentOf, groupEntries, hasMessage, sortEntries, splitPath, type ContextContent, type ContextEntry, type ContextSort } from './contextEntries';
import { formatNumber, formatShare, formatTokens } from './contextFormat';
import { entryKey, partOfEntry, shellKind, type ShellKind } from './contextParts';
import { ContextReveal } from './ContextReveal';
import { formatMessagePreviewTime } from './rawMessagePreview';
import { useGoToMessage } from './useGoToMessage';
import { useShellKindLabel } from './useShellKindLabel';

const FIRST_SHOWN = 5;
const SHOWN_STEP = 20;
const CONTENT_MAX_HEIGHT = 'max-h-80';
const BODY_STYLE: React.CSSProperties = { marginInlineStart: 31, paddingInlineStart: 12, paddingInlineEnd: 32 };
const SHELL_TITLE_STYLE: React.CSSProperties = { color: 'var(--tools-title)' };

type Place = { sessionId: string; directory: string };

export const ContextNumbers: React.FC<{ tokens: string; share: string; quiet?: boolean; expandable: boolean; open: boolean }> = ({ tokens, share, quiet, expandable, open }) => (
  <>
    <span className={cn('w-12 shrink-0 text-end tabular-nums', quiet ? 'text-muted-foreground' : 'font-medium text-foreground')}><bdi>{tokens}</bdi></span>
    <span className="w-11 shrink-0 text-end typography-micro tabular-nums text-muted-foreground"><bdi>{share}</bdi></span>
    {expandable
      ? <Icon name="arrow-right-s" className={cn('size-4 shrink-0 text-muted-foreground oc-chevron-turn', open && 'rotate-90 rtl:-rotate-90')} />
      : <span className="size-4 shrink-0" />}
  </>
);

const ShellLabel: React.FC<{ item: ContextItem; directory: string; open: boolean }> = ({ item, directory, open }) => {
  const messageIDs = React.useMemo(() => (item.messageID ? [item.messageID] : []), [item.messageID]);
  const parts = useSessionPartsForMessages(messageIDs, directory)[item.messageID ?? ''];
  const call = parts?.find((part): part is ToolPart => part.type === 'tool' && part.callID === item.callID);
  const title = shellTitleFromCallInput(call?.state.input);
  if (!title) return <span dir="ltr" className={cn('block truncate text-start text-[var(--tools-title)]', TOOL_COMMAND_CLASS)}>{item.label}</span>;
  return <ShellCallLabel title={title} command={item.label} open={open} titleStyle={SHELL_TITLE_STYLE} commandClassName={cn(TOOL_COMMAND_CLASS, 'text-muted-foreground')} />;
};

const EntryLabel: React.FC<{ category: ContextCategoryId; entry: ContextEntry; directory: string; open: boolean }> = ({ category, entry, directory, open }) => {
  const { t } = useI18n();
  const [item] = entry.items;
  if (category === 'shell') return <ShellLabel item={item} directory={directory} open={open} />;
  if (category === 'files') {
    const { name, folder } = splitPath(entry.label, directory);
    return (
      <span dir="ltr" className="flex min-w-0 gap-2" title={entry.label}>
        <span className="max-w-full shrink-0 truncate text-[var(--tools-title)]">{name}</span>
        <span className="min-w-0 truncate text-muted-foreground">{folder}</span>
      </span>
    );
  }
  if (category !== 'chat') return <span dir="auto" className="block truncate text-[var(--tools-title)]" title={entry.label}>{entry.label}</span>;
  return (
    <span className="flex min-w-0 gap-2">
      <span className="shrink-0 text-muted-foreground">{t(item.isWholeMessage ? 'contextSidebar.stats.user' : 'contextSidebar.stats.assistant')}</span>
      {open ? null : <span dir="auto" className="min-w-0 truncate text-[var(--tools-title)]">{entry.label}</span>}
    </span>
  );
};

const OpenFileAction: React.FC<{ part: ToolPart; directory: string; onToggle: () => void }> = ({ part, directory, onToggle }) => {
  const { t } = useI18n();
  const { quickOpenTarget, handleQuickOpen } = useToolRowOpenActions({
    part,
    normalizedPartTool: normalizeToolName(part.tool),
    input: part.state.input,
    metadata: 'metadata' in part.state ? part.state.metadata : undefined,
    currentDirectory: directory,
    isTaskTool: isSubagentTool(part.tool),
    onToggle,
  });
  if (!quickOpenTarget) return null;
  return <QuietAction label={t('chat.toolPart.openFile')} icon="external-link" onClick={() => handleQuickOpen({ stopPropagation: () => {} })} />;
};

const textOf = (content: ContextContent): string => {
  if (content.kind !== 'tool') return content.text;
  const { tool, state } = content.part;
  if (state.status === 'error') return state.error;
  return state.status === 'completed' ? getToolOutput(tool, state.output, state.metadata?.output, state.status) ?? '' : '';
};

const EntryContent: React.FC<{ content: ContextContent; directory: string }> = ({ content, directory }) => {
  const { t } = useI18n();
  if (content.kind === 'tool') {
    const { part } = content;
    return (
      <ToolPartErrorBoundary displayName={toolDisplayName(normalizeToolName(part.tool), t)} errorLabel={t('chat.toolPart.error')} resetKey={part} toolName={part.tool}>
        <ToolExpandedContent part={part} state={part.state} currentDirectory={directory} isExpanded presentation={null} headerActionsSlot={null} maxHeightClass={CONTENT_MAX_HEIGHT} />
      </ToolPartErrorBoundary>
    );
  }
  return (
    <ToolScrollableSection maxHeightClass={CONTENT_MAX_HEIGHT} disableHorizontal>
      {content.kind === 'markdown'
        ? <SimpleMarkdownRenderer content={content.text} variant="tool" enableFileReferences={false} />
        : <div dir="auto" className="typography-meta whitespace-pre-wrap break-words text-foreground">{content.text}</div>}
    </ToolScrollableSection>
  );
};

const EntryBody: React.FC<Place & { entry: ContextEntry; mark: string; onToggle: () => void }> = ({ entry, mark, sessionId, directory, onToggle }) => {
  const { t } = useI18n();
  const { copied, confirm } = useCopyConfirmation();
  const goToMessage = useGoToMessage(sessionId);
  const timeFormatPreference = useUIStore((state) => state.timeFormatPreference);
  const loaded = useFullSessionMessages(sessionId, entry.items.flatMap((item) => item.messageID ?? []), directory);
  if (loaded.status === 'loading') {
    return <BlockBody onToggle={onToggle} style={BODY_STYLE}><div className="min-h-6 typography-meta text-muted-foreground">{loaded.showProgress ? t('chat.toolPart.content.loading') : null}</div></BlockBody>;
  }
  if (loaded.status === 'failed') {
    return (
      <BlockBody onToggle={onToggle} style={BODY_STYLE}>
        <div role="status" className="flex items-center gap-2 typography-meta text-muted-foreground">
          <span>{t('chat.toolPart.content.loadFailed')}</span>
          <QuietAction label={t('chat.toolPart.content.retry')} onClick={loaded.retry} />
        </div>
      </BlockBody>
    );
  }
  const calls = entry.items
    .flatMap((item) => {
      const message = item.messageID ? loaded.messages.get(item.messageID) : undefined;
      return message ? [{ item, messageID: message.info.id, time: formatMessagePreviewTime(message.info.time.created, timeFormatPreference), content: contentOf(item, message) }] : [];
    })
    .sort((a, b) => (a.messageID < b.messageID ? -1 : a.messageID > b.messageID ? 1 : 0));
  const latest = calls[calls.length - 1];
  const { content } = latest;
  const outputHasCopyButton = content?.kind === 'tool' && isShellTool(content.part.tool) && 'output' in content.part.state && Boolean(content.part.state.output);
  const text = content && !outputHasCopyButton ? textOf(content) : '';
  return (
    <BlockBody onToggle={onToggle} style={BODY_STYLE}>
      <div className="space-y-2">
        {calls.length > 1 ? (
          <ul className="typography-micro tabular-nums text-muted-foreground">
            {calls.map((call) => (
              <li key={call.item.id} className="flex h-5 items-center justify-between gap-3">
                <span className="truncate">{call.content?.kind === 'tool' ? `${toolDisplayName(normalizeToolName(call.content.part.tool), t)} · ` : ''}{call.time}</span>
                <bdi>{mark}{formatTokens(call.item.tokens)}</bdi>
              </li>
            ))}
          </ul>
        ) : null}
        {content ? <EntryContent content={content} directory={directory} /> : null}
        <div className="flex flex-wrap items-center gap-x-4">
          <QuietAction label={t('chat.workStatus.pinned.reveal')} icon="message-2" onClick={() => goToMessage(latest.messageID)} />
          {content?.kind === 'tool' ? <OpenFileAction part={content.part} directory={directory} onToggle={onToggle} /> : null}
          {text ? (
            <QuietAction
              label={t(copied === text ? 'contextSidebar.actions.copied' : 'contextSidebar.actions.copy')}
              icon={copied === text ? 'check' : 'file-copy'}
              onClick={() => void copyTextToClipboard(text).then((result) => { if (result.ok) confirm(text); })}
            />
          ) : null}
          <span className="flex h-6 grow items-center justify-end whitespace-nowrap typography-micro tabular-nums text-muted-foreground">{latest.time}</span>
        </div>
      </div>
    </BlockBody>
  );
};

type EntryRowProps = Place & {
  category: ContextCategoryId;
  entry: ContextEntry;
  share: number;
  mark: string;
  open: boolean;
  lit: boolean;
  onToggle: (key: string) => void;
  onHot: (ids: readonly string[]) => void;
};

const EntryRow = React.memo<EntryRowProps>(({ category, entry, share, mark, open, lit, sessionId, directory, onToggle, onHot }) => {
  const bodyId = React.useId();
  const expandable = hasMessage(entry);
  const content = (
    <>
      {category === 'files' ? <FileTypeIcon filePath={entry.label} className="size-3.5" /> : <span className="size-3.5 shrink-0" />}
      <span className="min-w-0 flex-1">
        <EntryLabel category={category} entry={entry} directory={directory} open={open} />
      </span>
      <ContextNumbers tokens={`${mark}${formatTokens(entry.tokens)}`} share={`${mark}${formatShare(share)}`} quiet expandable={expandable} open={open} />
    </>
  );
  const className = cn('flex min-h-7 w-full items-center gap-2 rounded-md px-2 py-0.5 text-start', TOOL_ROW_DESCRIPTION_CLASS, lit && 'bg-interactive-hover/60');
  const hover = { onPointerEnter: () => onHot([partOfEntry(category, entry)]), onPointerLeave: () => onHot([]) };
  if (!expandable) return <li className={className} {...hover}>{content}</li>;
  const toggle = () => onToggle(entryKey(category, entry));
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={toggle} {...hover} className={cn(className, 'oc-control-focus hover:bg-interactive-hover/60')}>
        {content}
      </button>
      <ContextReveal open={open} id={bodyId}>
        <EntryBody entry={entry} mark={mark} sessionId={sessionId} directory={directory} onToggle={toggle} />
      </ContextReveal>
    </li>
  );
});

type ContextEntryListProps = Place & {
  row: ContextRow;
  total: number;
  mark: string;
  kind: ShellKind | null;
  onShowAllKinds: () => void;
  entriesOpen: ReadonlyMap<string, boolean>;
  onToggleEntry: (key: string) => void;
  lit: readonly string[];
  onHot: (ids: readonly string[]) => void;
};

export const ContextEntryList: React.FC<ContextEntryListProps> = ({ row, total, mark, kind, onShowAllKinds, entriesOpen, onToggleEntry, lit, onHot, sessionId, directory }) => {
  const { t } = useI18n();
  const shellKindLabel = useShellKindLabel();
  const [sort, setSort] = React.useState<ContextSort>('largest');
  const [limit, setLimit] = React.useState(FIRST_SHOWN);
  const entries = React.useMemo(() => {
    const all = sortEntries(groupEntries(row.id, row.items), sort);
    return kind === null ? all : all.filter((entry) => shellKind(entry.label) === kind);
  }, [kind, row, sort]);
  const shown = entries.filter((entry, index) => index < limit || entriesOpen.has(entryKey(row.id, entry)));
  const hidden = entries.length - shown.length;
  return (
    <div className="pb-2">
      {kind !== null ? (
        <div className="flex items-center justify-between gap-3 py-1 pe-2 ps-[1.875rem] typography-micro text-muted-foreground">
          <span className="truncate">{shellKindLabel(kind)}</span>
          <QuietAction label={t('chat.workStatus.sections.showAll')} onClick={onShowAllKinds} />
        </div>
      ) : entries.length > 1 ? (
        <div className="flex items-center justify-between gap-3 py-1 pe-2 ps-[1.875rem] typography-micro text-muted-foreground">
          <span className="truncate tabular-nums">
            {row.count > row.items.length
              ? t('contextComposition.largestItems', { shown: row.items.length, total: formatNumber(row.count) })
              : t('contextComposition.items.count', { count: formatNumber(row.count) })}
          </span>
          <SortableTabsStrip
            items={[{ id: 'largest', label: t('contextComposition.items.largest') }, { id: 'newest', label: t('contextComposition.items.newest') }]}
            activeId={sort}
            onSelect={(next) => setSort(next === 'newest' ? 'newest' : 'largest')}
            variant="active-pill"
            layoutMode="fit"
            intrinsicWidth
          />
        </div>
      ) : null}
      <ul className="space-y-0.5">
        {shown.map((entry) => (
          <EntryRow
            key={entry.id}
            category={row.id}
            entry={entry}
            share={entry.tokens / total}
            mark={mark}
            open={entriesOpen.get(entryKey(row.id, entry)) === true}
            lit={lit.includes(partOfEntry(row.id, entry))}
            onToggle={onToggleEntry}
            onHot={onHot}
            sessionId={sessionId}
            directory={directory}
          />
        ))}
      </ul>
      {hidden > 0 ? (
        <div className="ps-[1.875rem]">
          <QuietAction label={t('chat.workStatus.list.showMore', { count: Math.min(hidden, SHOWN_STEP) })} onClick={() => setLimit(limit + SHOWN_STEP)} />
        </div>
      ) : null}
    </div>
  );
};
