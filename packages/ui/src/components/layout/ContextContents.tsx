import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { HoverTooltip } from '@/components/ui/row-tooltip';
import { useI18n } from '@/lib/i18n';
import { formatCompactNumber } from '@/lib/numberFormat';
import type { ContextCategoryId, ContextRequest } from '@/lib/opencode/session-context-report';
import { cn } from '@/lib/utils';
import { CONTEXT_CATEGORIES } from './contextCategories';
import { groupRequests, type ContextComposition, type ContextRequestBar, type ContextRow } from './contextComposition';
import { ContextEntryList, ContextNumbers } from './ContextEntryList';
import { formatShare, formatTokens } from './contextFormat';
import { ContextMap } from './ContextMap';
import type { ContextPart, ShellKind } from './contextParts';
import { ContextReveal } from './ContextReveal';
import { ContextSectionTitle } from './ContextSectionTitle';

export type RailTick = { percent: number; label: string; color: string };

export const ContextRail: React.FC<{
  rows: readonly ContextRow[];
  total: number;
  usedPercent: number;
  ticks: readonly RailTick[];
  label: string;
}> = ({ rows, total, usedPercent, ticks, label }) => (
  <div className="relative mt-3" role="img" aria-label={[label, ...ticks.map((tick) => tick.label)].join('. ')}>
    <div className="flex h-1 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]">
      <div className="flex h-full gap-px" style={{ width: `${Math.min(100, usedPercent)}%` }}>
        {rows.length === 0 ? <span className="h-full w-full bg-muted-foreground" /> : rows.map((row) => (
          <span key={row.id} className="h-full" style={{ width: `${(row.tokens / total) * 100}%`, backgroundColor: CONTEXT_CATEGORIES[row.id].color }} />
        ))}
      </div>
    </div>
    {ticks.map((tick) => (
      <HoverTooltip key={tick.label} label={tick.label}>
        <span className="absolute -top-1.5 flex h-4 w-3 -translate-x-1/2 justify-center rtl:translate-x-1/2" style={{ insetInlineStart: `${tick.percent}%` }}>
          <span className="my-auto h-2.5 w-[1.5px] rounded-full" style={{ backgroundColor: tick.color }} />
        </span>
      </HoverTooltip>
    ))}
  </div>
);

type Selection = readonly ContextCategoryId[];
type Hot = { ids: readonly string[]; from: 'map' | 'rows' };
const NOTHING: readonly never[] = [];
const NOTHING_HOT: Hot = { ids: NOTHING, from: 'rows' };
const NO_ENTRIES: ReadonlyMap<string, boolean> = new Map();

const ContextRowItem: React.FC<
  { open: boolean; lit: boolean; onToggle: () => void; list: Omit<React.ComponentProps<typeof ContextEntryList>, 'row' | 'total' | 'mark'> }
  & Pick<React.ComponentProps<typeof ContextEntryList>, 'row' | 'total' | 'mark'>
> = ({ row, total, mark, open, lit, onToggle, list }) => {
  const { t } = useI18n();
  const itemsId = React.useId();
  const share = row.tokens / total;
  const look = CONTEXT_CATEGORIES[row.id];
  const content = (
    <>
      <Icon name={look.icon} className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate text-start text-foreground">{t(look.labelKey)}</span>
      <span aria-hidden className="hidden h-[3px] w-16 shrink-0 overflow-hidden rounded-full @min-[24rem]:block bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]">
        <span className="block h-full min-w-0.5 rounded-full" style={{ width: `${share * 100}%`, backgroundColor: look.color }} />
      </span>
      <ContextNumbers tokens={`${mark}${formatTokens(row.tokens)}`} share={`${mark}${formatShare(share)}`} expandable={row.items.length > 0} open={open} />
    </>
  );
  const className = cn('flex h-7 w-full items-center gap-2 rounded-md px-2 typography-ui-label tabular-nums', lit && 'bg-interactive-hover/60');
  const hover = { onPointerEnter: () => list.onHot([row.id]), onPointerLeave: () => list.onHot(NOTHING) };
  if (row.items.length === 0) return <div className={className} {...hover}>{content}</div>;
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={itemsId} onClick={onToggle} {...hover} className={cn(className, 'oc-control-focus oc-row-reach-0.5 hover:bg-interactive-hover/60')}>
        {content}
      </button>
      <ContextReveal open={open} id={itemsId}>
        <ContextEntryList row={row} total={total} mark={mark} {...list} />
      </ContextReveal>
    </div>
  );
};

export const ContextContents: React.FC<{ composition: ContextComposition; sessionId: string; directory: string }> = ({ composition, sessionId, directory }) => {
  const { t } = useI18n();
  const [chosen, setChosen] = React.useState<Selection>(NOTHING);
  const [kind, setKind] = React.useState<ShellKind | null>(null);
  const [entriesOpen, setEntriesOpen] = React.useState(NO_ENTRIES);
  const [hot, setHot] = React.useState(NOTHING_HOT);
  const selected = chosen.filter((id) => composition.rows.some((row) => row.id === id));
  const choose = (ids: Selection) => {
    const opening = ids.filter((id) => !selected.includes(id));
    if (opening.includes('shell')) setKind(null);
    if (opening.length > 0) setEntriesOpen((held) => new Map([...held].filter(([key]) => !opening.some((id) => key.startsWith(`${id}/`)))));
    setChosen(ids);
  };
  const select = (ids: Selection) => choose(selected.join() === ids.join() ? NOTHING : ids);
  const toggle = (id: ContextCategoryId) => choose(selected.includes(id) ? selected.filter((open) => open !== id) : [id]);
  const toggleEntry = React.useCallback((key: string) => setEntriesOpen((held) => new Map(held).set(key, held.get(key) !== true)), []);
  const heatFromMap = React.useCallback((ids: readonly string[]) => setHot({ ids, from: 'map' }), []);
  const heatFromRows = React.useCallback((ids: readonly string[]) => setHot({ ids, from: 'rows' }), []);
  const showAllKinds = React.useCallback(() => setKind(null), []);
  const pickPart = (part: ContextPart) => {
    if (part.type === 'kind') setKind(kind === part.kind ? null : part.kind);
    if (part.type === 'entry') toggleEntry(part.id);
  };
  const pickedParts = new Set([...entriesOpen].filter(([, open]) => open).map(([key]) => key));
  if (kind !== null) pickedParts.add(`kind/${kind}`);
  const lit = hot.from === 'map' ? hot.ids : NOTHING;
  const mark = composition.estimated ? '~' : '';
  return (
    <>
      <ContextMap composition={composition} selected={selected} onSelect={select} pickedParts={pickedParts} onPickPart={pickPart} hot={hot.ids} onHot={heatFromMap} />
      {(['session', 'setup'] as const).map((group) => {
        const rows = composition.rows.filter((row) => CONTEXT_CATEGORIES[row.id].group === group);
        if (rows.length === 0) return null;
        const tokens = rows.reduce((sum, row) => sum + row.tokens, 0);
        return (
          <section key={group}>
            <ContextSectionTitle end={<bdi className="tabular-nums">{mark}{formatTokens(tokens)}</bdi>}>
              {t(group === 'session' ? 'chat.workStatus.section.session' : 'contextComposition.section.setup')}
            </ContextSectionTitle>
            <div className="@container oc-tile space-y-0.5 rounded-xl p-1">
              {rows.map((row) => (
                <ContextRowItem
                  key={row.id}
                  row={row}
                  total={composition.total}
                  mark={mark}
                  open={selected.includes(row.id)}
                  lit={lit.includes(row.id)}
                  onToggle={() => toggle(row.id)}
                  list={{
                    sessionId, directory, entriesOpen, lit,
                    kind: row.id === 'shell' ? kind : null,
                    onShowAllKinds: showAllKinds, onToggleEntry: toggleEntry, onHot: heatFromRows,
                  }}
                />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
};

const MODES = ['added', 'total', 'cache'] as const;
type Mode = (typeof MODES)[number];
const MAX_BARS = 48;

const TITLE_KEYS = {
  added: 'contextComposition.chart.addedTitle',
  total: 'contextComposition.chart.totalTitle',
  cache: 'contextComposition.chart.cacheTitle',
} as const;
const MODE_KEYS = {
  added: 'contextComposition.chart.added',
  total: 'contextComposition.chart.total',
  cache: 'contextComposition.chart.cache',
} as const;

const valueOf = (bar: ContextRequestBar, mode: Mode): string => {
  if (mode === 'cache') return `${Math.round(bar.cacheHit * 100)}%`;
  return mode === 'added' ? `+${formatCompactNumber(bar.added)}` : formatCompactNumber(bar.total);
};

export const ContextRequests: React.FC<{ requests: readonly ContextRequest[]; numbered: boolean; limit: number }> = ({ requests, numbered, limit }) => {
  const { t } = useI18n();
  const [mode, setMode] = React.useState<Mode>('added');
  const [picked, setPicked] = React.useState<number | null>(null);
  const bars = React.useMemo(() => groupRequests(requests, MAX_BARS), [requests]);
  if (bars.length === 0) return null;
  const peak = Math.max(1, ...bars.map((bar) => bar.added));
  const highest = Math.max(limit, ...bars.map((bar) => bar.total));
  const heightOf = (bar: ContextRequestBar) => (mode === 'cache' ? bar.cacheHit : mode === 'added' ? bar.added / peak : bar.total / highest);
  const last = bars[bars.length - 1];
  const describe = (bar: ContextRequestBar) => {
    if (!numbered) return valueOf(bar, mode);
    const name = bar.first === bar.last
      ? t('contextComposition.chart.request', { number: bar.first })
      : t('contextComposition.chart.requests', { first: bar.first, last: bar.last });
    return `${name} · ${valueOf(bar, mode)}`;
  };
  const scale = mode === 'added'
    ? t('contextComposition.chart.peak', { tokens: formatCompactNumber(peak) })
    : mode === 'cache' ? '0–100%' : limit > 0 ? t('contextUsage.tooltip.contextLimit', { tokens: formatCompactNumber(limit) }) : '';
  const position = Math.min(picked ?? bars.length - 1, bars.length - 1);
  const numberOf = (number: number) => (numbered ? `#${number} · ` : '');
  return (
    <section>
      <ContextSectionTitle
        end={(
          <span className="flex gap-0.5">
            {MODES.map((entry) => (
              <button
                key={entry}
                type="button"
                aria-pressed={entry === mode}
                onClick={() => setMode(entry)}
                className={cn('oc-control-focus rounded px-1.5 py-0.5 hover:text-foreground', entry === mode && 'font-medium text-foreground')}
              >
                {t(MODE_KEYS[entry])}
              </button>
            ))}
          </span>
        )}
      >
        {t(TITLE_KEYS[mode])}
      </ContextSectionTitle>
      <div dir="ltr" className="oc-tile rounded-xl px-3 pb-2 pt-3">
        <div className="relative flex h-11 items-end gap-0.5" style={{ maxWidth: `${bars.length * 1.875}rem` }}>
          <input
            type="range"
            min={0}
            max={bars.length - 1}
            value={position}
            aria-label={t(TITLE_KEYS[mode])}
            aria-valuetext={describe(bars[position])}
            onFocus={() => setPicked(position)}
            onBlur={() => setPicked(null)}
            onChange={(event) => setPicked(event.target.valueAsNumber)}
            className="peer pointer-events-none absolute inset-0 z-10 m-0 size-full opacity-0 pointer-coarse:pointer-events-auto"
          />
          <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-md peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-foreground" />
          {bars.map((bar, index) => (
            <HoverTooltip key={bar.id} label={describe(bar)}>
              <span aria-hidden className="flex h-full max-w-7 flex-1 items-end">
                <span
                  className={cn('min-h-px w-full rounded-[1px]', picked !== null && index !== position && 'opacity-40')}
                  style={{ height: `${heightOf(bar) * 100}%`, backgroundColor: mode === 'added' ? CONTEXT_CATEGORIES[bar.category].color : 'var(--muted-foreground)' }}
                />
              </span>
            </HoverTooltip>
          ))}
        </div>
        <div className="mt-1 flex justify-between gap-3 text-[0.6875rem] tabular-nums text-muted-foreground">
          <span>{numberOf(1)}{formatCompactNumber(requests[0].promptTokens)}</span>
          <span dir="auto" className={cn(picked !== null && 'text-foreground')}>{picked === null ? scale : describe(bars[position])}</span>
          <span>{numberOf(last.last)}{formatCompactNumber(last.total)}</span>
        </div>
      </div>
    </section>
  );
};
