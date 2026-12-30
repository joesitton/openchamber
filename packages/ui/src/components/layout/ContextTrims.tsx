import React from 'react';
import { QuietAction } from '@/components/chat/message/parts/ToolResultParts';
import { ToolScrollableSection } from '@/components/chat/message/parts/toolRow/ToolScrollableSection';
import { useElementSize } from '@/hooks/useElementSize';
import { useOriginalMessages } from '@/hooks/useMagicContext';
import { useI18n } from '@/lib/i18n';
import type { MagicContext } from '@/lib/magicContext';
import type { SessionContextReport } from '@/lib/opencode/session-context-report';
import { formatDateTimeForPreference, formatTimeForPreference } from '@/lib/timeFormat';
import { useUIStore } from '@/stores/useUIStore';
import { formatTokens } from './contextFormat';
import { ContextSectionTitle } from './ContextSectionTitle';
import { lastTrimDay, nearestTrim, sizeScale, timeTicks, type TrimDay, type TrimPoint } from './trimDay';
import { useGoToMessage } from './useGoToMessage';

const PLOT_START = 42;
const PLOT_END = 8;
const PLOT_TOP = 6;
const PLOT_HEIGHT = 92;
const CHART_HEIGHT = PLOT_TOP + PLOT_HEIGHT + 24;
const COLUMN_WIDTH = 24;
const TIME_LABEL_WIDTH = 84;
const MOST_TIME_LABELS = 7;
const TRIM_COLOR = 'var(--status-warning)';
const LINE_COLOR = 'var(--chart-1)';

const TrimChart: React.FC<{
  day: TrimDay;
  limit: number | null;
  selected: number;
  hovered: number | null;
  label: string;
  describe: (trim: TrimPoint) => string;
  onSelect: (position: number) => void;
  onHover: (position: number | null) => void;
}> = ({ day, limit, selected, hovered, label, describe, onSelect, onHover }) => {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const [usesKeys, setUsesKeys] = React.useState(false);
  const dragging = React.useRef(false);
  const timeFormatPreference = useUIStore((state) => state.timeFormatPreference);
  const width = size?.width ?? 0;
  const plotWidth = Math.max(1, width - PLOT_START - PLOT_END);
  const lastIndex = Math.max(1, day.sizes.length - 1);
  const { top, ticks } = sizeScale(day.sizes, limit);
  const xOf = (index: number) => PLOT_START + (index / lastIndex) * plotWidth;
  const yOf = (tokens: number) => PLOT_TOP + PLOT_HEIGHT * (1 - tokens / top);
  const line = day.sizes.map((tokens, index) => `${xOf(index).toFixed(1)},${yOf(tokens).toFixed(1)}`).join(' ');
  const times = timeTicks(day.times.length, Math.min(MOST_TIME_LABELS, Math.max(2, Math.floor(plotWidth / TIME_LABEL_WIDTH))));
  const trimAt = (event: React.PointerEvent<HTMLElement>) => (
    nearestTrim(day.trims, ((event.clientX - event.currentTarget.getBoundingClientRect().left - PLOT_START) / plotWidth) * lastIndex)
  );
  const stopDragging = () => { dragging.current = false; };

  return (
    <div
      ref={ref}
      dir="ltr"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={day.trims.length}
      aria-valuenow={selected + 1}
      aria-valuetext={describe(day.trims[selected])}
      className="cursor-pointer touch-pan-y select-none outline-none"
      style={{ height: CHART_HEIGHT }}
      onPointerDown={(event) => {
        dragging.current = true;
        setUsesKeys(false);
        event.currentTarget.setPointerCapture(event.pointerId);
        onSelect(trimAt(event));
      }}
      onPointerMove={(event) => {
        const position = trimAt(event);
        onHover(position);
        if (dragging.current) onSelect(position);
      }}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onPointerLeave={() => onHover(null)}
      onFocus={() => setUsesKeys(!dragging.current)}
      onBlur={() => setUsesKeys(false)}
      onKeyDown={(event) => {
        const next = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: day.trims.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        setUsesKeys(true);
        onSelect(Math.max(0, Math.min(day.trims.length - 1, next)));
      }}
    >
      {width > 0 ? (
        <svg aria-hidden width={width} height={CHART_HEIGHT} className="block text-[0.625rem] tabular-nums">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={PLOT_START} x2={width - PLOT_END} y1={yOf(tick)} y2={yOf(tick)} stroke="var(--foreground)" opacity={0.08} />
              <text x={PLOT_START - 8} y={yOf(tick) + 3.5} textAnchor="end" fill="var(--muted-foreground)">{formatTokens(tick)}</text>
            </g>
          ))}
          {limit !== null ? (
            <>
              <line x1={PLOT_START} x2={width - PLOT_END} y1={yOf(limit)} y2={yOf(limit)} stroke={TRIM_COLOR} strokeDasharray="3 3" opacity={0.6} />
              <text x={PLOT_START - 8} y={yOf(limit) + 3.5} textAnchor="end" fill={TRIM_COLOR}>{formatTokens(limit)}</text>
            </>
          ) : null}
          {times.map((index, position) => (
            <text
              key={index}
              x={xOf(index)}
              y={CHART_HEIGHT - 4}
              textAnchor={position === 0 ? 'start' : position === times.length - 1 ? 'end' : 'middle'}
              fill="var(--muted-foreground)"
            >
              {formatTimeForPreference(day.times[index], timeFormatPreference)}
            </text>
          ))}
          <polygon points={`${PLOT_START},${yOf(0)} ${line} ${xOf(day.sizes.length - 1)},${yOf(0)}`} fill={LINE_COLOR} opacity={0.14} />
          {day.trims.map((trim, position) => (
            <rect
              key={trim.id}
              x={xOf(trim.index) - COLUMN_WIDTH / 2}
              y={PLOT_TOP}
              width={COLUMN_WIDTH}
              height={PLOT_HEIGHT}
              fill="var(--foreground)"
              className="transition-opacity duration-[120ms] ease-out motion-reduce:transition-none"
              opacity={position === hovered ? 0.1 : position === selected ? 0.07 : 0}
            />
          ))}
          <polyline points={line} fill="none" stroke={LINE_COLOR} strokeWidth={1.5} />
          {day.trims.map((trim, position) => (
            <g key={trim.id}>
              {usesKeys && position === selected ? <circle cx={xOf(trim.index)} cy={yOf(trim.after)} r={10} fill="var(--foreground)" opacity={0.22} /> : null}
              <circle
                cx={xOf(trim.index)}
                cy={yOf(trim.after)}
                r={position === selected ? 5.5 : position === hovered ? 5 : 3.5}
                fill={position === selected ? 'var(--foreground)' : TRIM_COLOR}
                stroke="var(--background)"
                strokeWidth={2}
              />
            </g>
          ))}
        </svg>
      ) : null}
    </div>
  );
};

const Originals: React.FC<{ sessionId: string; directory: string; start: number; end: number }> = ({ sessionId, directory, start, end }) => {
  const { t } = useI18n();
  const { status, messages, hasMore, load } = useOriginalMessages(sessionId, directory, start, end);
  const goToMessage = useGoToMessage(sessionId);
  if (status === 'ready' && !hasMore && messages.length === 0) {
    return <p className="typography-meta text-muted-foreground">{t('contextComposition.trims.noOriginal')}</p>;
  }
  return (
    <ToolScrollableSection maxHeightClass="max-h-80" disableHorizontal>
      <ul className="-mx-2 space-y-0.5">
        {messages.map((message) => (
          <li key={message.id}>
            <button
              type="button"
              onClick={() => goToMessage(message.id)}
              className="oc-control-focus block w-full rounded-md px-2 py-1 text-start typography-meta hover:bg-interactive-hover/60"
            >
              <span className="text-muted-foreground">{t(message.role === 'user' ? 'contextSidebar.stats.user' : 'contextSidebar.stats.assistant')}</span>
              <span dir="auto" className="line-clamp-3 whitespace-pre-line break-words text-foreground">{message.text}</span>
            </button>
          </li>
        ))}
      </ul>
      {status === 'loading' ? <div className="min-h-9" /> : null}
      {status === 'failed' ? (
        <div role="status" className="flex items-center gap-2 typography-meta text-muted-foreground">
          <span>{t('chat.toolPart.content.loadFailed')}</span>
          <QuietAction label={t('chat.toolPart.content.retry')} onClick={load} />
        </div>
      ) : null}
      {status === 'ready' && hasMore ? <QuietAction label={t('sessions.sidebar.group.showMore')} onClick={load} /> : null}
    </ToolScrollableSection>
  );
};

const TrimDetails: React.FC<{ trim: TrimPoint; sessionId: string; directory: string }> = ({ trim, sessionId, directory }) => {
  const { t } = useI18n();
  const [showsOriginal, setShowsOriginal] = React.useState(false);
  const { summaries } = trim;
  const range = summaries.length > 0
    ? { start: Math.min(...summaries.map(({ start }) => start)), end: Math.max(...summaries.map(({ end }) => end)) }
    : null;
  return (
    <div className="border-t border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] px-3 py-2.5">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="typography-ui-label font-medium tabular-nums text-foreground">{t('contextComposition.trims.cleared', { tokens: formatTokens(trim.before - trim.after) })}</span>
        {range ? (
          <QuietAction
            label={t(showsOriginal ? 'contextComposition.trims.showSummary' : 'contextComposition.trims.showOriginal')}
            onClick={() => setShowsOriginal(!showsOriginal)}
          />
        ) : null}
      </div>
      <div className="mt-1.5">
        {!range ? <p className="typography-meta text-muted-foreground">{t('contextComposition.trims.noSummary')}</p> : null}
        {range && showsOriginal ? <Originals key={`${range.start}-${range.end}`} sessionId={sessionId} directory={directory} {...range} /> : null}
        {range && !showsOriginal ? (
          <ToolScrollableSection maxHeightClass="max-h-80" disableHorizontal>
            <ul className="space-y-1">
              {summaries.map((summary) => <li key={summary.start} dir="auto" className="typography-meta text-foreground">{summary.title}</li>)}
            </ul>
          </ToolScrollableSection>
        ) : null}
      </div>
      {range ? <p className="mt-1.5 typography-micro tabular-nums text-muted-foreground">{t('contextComposition.trims.messages', { first: range.start, last: range.end })}</p> : null}
    </div>
  );
};

export const ContextTrims: React.FC<{
  report: SessionContextReport;
  context: NonNullable<MagicContext>;
  sessionId: string;
  directory: string;
}> = ({ report, context, sessionId, directory }) => {
  const { t } = useI18n();
  const [picked, setPicked] = React.useState<string | null>(null);
  const [hovered, setHovered] = React.useState<number | null>(null);
  const timeFormatPreference = useUIStore((state) => state.timeFormatPreference);
  const day = React.useMemo(() => lastTrimDay(report.requests, report.allRequests, context.trims, Date.now()), [context.trims, report]);
  if (!day) return null;

  const found = day.trims.findIndex((trim) => trim.id === picked);
  const selected = found === -1 ? day.trims.length - 1 : found;
  const shown = day.trims[hovered ?? selected] ?? day.trims[selected];
  const timeOf = (trim: TrimPoint) => (
    day.isToday
      ? formatTimeForPreference(trim.at, timeFormatPreference)
      : formatDateTimeForPreference(trim.at, timeFormatPreference, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  );
  const change = (trim: TrimPoint) => `${formatTokens(trim.before)} → ${formatTokens(trim.after)}`;
  const title = t(day.isToday && day.isWhole ? 'contextComposition.trims.today' : 'contextComposition.trims.recent');
  return (
    <section>
      <ContextSectionTitle
        end={(
          <bdi className="tabular-nums">
            <span className="font-medium text-foreground">{timeOf(shown)}</span> · {change(shown)}
          </bdi>
        )}
      >
        {title}
      </ContextSectionTitle>
      <div className="oc-tile rounded-xl">
        <div className="px-1 pb-1.5 pt-2">
          <TrimChart
            day={day}
            limit={context.limit}
            selected={selected}
            hovered={hovered}
            label={title}
            describe={(trim) => `${timeOf(trim)}, ${change(trim)}`}
            onSelect={(position) => setPicked(day.trims[position].id)}
            onHover={setHovered}
          />
        </div>
        <TrimDetails key={day.trims[selected].id} trim={day.trims[selected]} sessionId={sessionId} directory={directory} />
      </div>
    </section>
  );
};
