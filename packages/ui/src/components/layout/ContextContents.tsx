import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { HoverTooltip } from '@/components/ui/row-tooltip';
import { useI18n } from '@/lib/i18n';
import { formatCompactNumber } from '@/lib/numberFormat';
import type { ContextCategoryId, ContextRequest } from '@/lib/opencode/session-context-report';
import { cn } from '@/lib/utils';
import { CONTEXT_CATEGORIES } from './contextCategories';
import { groupRequests, layoutMap, type ContextComposition, type ContextRequestBar, type ContextRow } from './contextComposition';

const formatTokens = (tokens: number): string => formatCompactNumber(Math.round(tokens));

const formatShare = (share: number): string => {
  if (share < 0.001) return '<0.1%';
  return share < 0.01 ? `${(share * 100).toFixed(1)}%` : `${Math.round(share * 100)}%`;
};

const SectionTitle: React.FC<{ children: React.ReactNode; end?: React.ReactNode }> = ({ children, end }) => (
  <div className="mb-1.5 mt-5 flex items-center justify-between gap-3 typography-micro text-muted-foreground">
    <span>{children}</span>
    {end}
  </div>
);

export const ContextRail: React.FC<{
  rows: readonly ContextRow[];
  total: number;
  usedPercent: number;
  tickPercent: number | null;
  tickLabel: string;
  label: string;
}> = ({ rows, total, usedPercent, tickPercent, tickLabel, label }) => (
  <div className="relative mt-3" role="img" aria-label={tickPercent === null ? label : `${label}. ${tickLabel}`}>
    <div className="flex h-1 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]">
      <div className="flex h-full gap-px" style={{ width: `${Math.min(100, usedPercent)}%` }}>
        {rows.length === 0 ? <span className="h-full w-full bg-muted-foreground" /> : rows.map((row) => (
          <span key={row.id} className="h-full" style={{ width: `${(row.tokens / total) * 100}%`, backgroundColor: CONTEXT_CATEGORIES[row.id].color }} />
        ))}
      </div>
    </div>
    {tickPercent !== null ? (
      <HoverTooltip label={tickLabel}>
        <span className="absolute -top-1.5 flex h-4 w-3 -translate-x-1/2 justify-center rtl:translate-x-1/2" style={{ insetInlineStart: `${tickPercent}%` }}>
          <span className="my-auto h-2.5 w-[1.5px] rounded-full bg-muted-foreground" />
        </span>
      </HoverTooltip>
    ) : null}
  </div>
);

type Selection = readonly ContextCategoryId[];
const NOTHING: Selection = [];

const ContextMap: React.FC<{ composition: ContextComposition; selected: Selection; onSelect: (ids: Selection) => void }> = ({ composition, selected, onSelect }) => {
  const { t } = useI18n();
  const tiles = React.useMemo(() => layoutMap(composition.rows), [composition.rows]);
  const mark = composition.estimated ? '~' : '';
  return (
    <div className="relative h-24">
      {tiles.map((tile) => {
        const folded = tile.ids.length > 1;
        const look = CONTEXT_CATEGORIES[tile.ids[0]];
        const label = folded ? t('contextComposition.category.other') : t(look.labelKey);
        const share = `${mark}${formatShare(tile.tokens / composition.total)}`;
        const tokens = `${mark}${formatTokens(tile.tokens)}`;
        const color = folded ? 'var(--muted-foreground)' : look.color;
        const active = selected.length === 0 || tile.ids.some((id) => selected.includes(id));
        return (
          <HoverTooltip key={tile.ids.join()} label={`${label} · ${tokens} (${share})`}>
            <button
              type="button"
              aria-label={`${label}, ${tokens}, ${share}`}
              aria-pressed={selected.length > 0 && active}
              onClick={() => onSelect(tile.ids)}
              className={cn('oc-control-focus absolute rounded-md p-px text-start transition-opacity', !active && 'opacity-40')}
              style={{ insetInlineStart: `${tile.left}%`, top: `${tile.top}%`, width: `${tile.width}%`, height: `${tile.height}%` }}
            >
              <span
                className="[container-type:size] flex size-full flex-col justify-between overflow-hidden rounded-[5px] hover:brightness-110"
                style={{ backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)` }}
              >
                <span className="flex size-full items-center justify-center text-muted-foreground @min-[4rem]:hidden">
                  <Icon name={folded ? 'more' : look.icon} className="size-3.5 [@container(max-height:1rem)]:hidden" />
                </span>
                <span className="hidden min-w-0 truncate px-2 pt-1.5 text-[0.6875rem] leading-4 text-foreground @min-[4rem]:block">{label}</span>
                <span className="hidden min-w-0 items-baseline gap-1.5 truncate px-2 pb-1.5 tabular-nums @min-[4rem]:flex [@container(max-height:2.5rem)]:!hidden">
                  <span className="typography-ui-label font-medium text-foreground"><bdi>{share}</bdi></span>
                  <span className="hidden text-[0.6875rem] text-muted-foreground @min-[6rem]:inline"><bdi>{tokens}</bdi></span>
                </span>
              </span>
            </button>
          </HoverTooltip>
        );
      })}
    </div>
  );
};

const ContextRowItem: React.FC<{
  row: ContextRow;
  share: number;
  mark: string;
  open: boolean;
  dimmed: boolean;
  onToggle: () => void;
}> = ({ row, share, mark, open, dimmed, onToggle }) => {
  const { t } = useI18n();
  const itemsId = React.useId();
  const look = CONTEXT_CATEGORIES[row.id];
  const content = (
    <>
      <Icon name={look.icon} className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate text-start text-foreground">{t(look.labelKey)}</span>
      <span aria-hidden className="h-[3px] w-16 shrink-0 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]">
        <span className="block h-full min-w-0.5 rounded-full" style={{ width: `${share * 100}%`, backgroundColor: look.color }} />
      </span>
      <span className="w-12 shrink-0 text-end font-medium text-foreground"><bdi>{mark}{formatTokens(row.tokens)}</bdi></span>
      <span className="w-11 shrink-0 text-end typography-micro text-muted-foreground"><bdi>{mark}{formatShare(share)}</bdi></span>
    </>
  );
  const className = cn('flex h-7 w-full items-center gap-2 px-3 typography-ui-label tabular-nums transition-opacity', dimmed && 'opacity-40');
  if (row.items.length === 0) return <div className={className}>{content}</div>;
  return (
    <>
      <button type="button" aria-expanded={open} aria-controls={itemsId} onClick={onToggle} className={cn(className, 'oc-control-focus hover:bg-[var(--interactive-hover)]')}>
        {content}
      </button>
      {open ? (
        <ul id={itemsId} className="pb-1.5 pe-3 ps-[2.125rem] typography-micro tabular-nums text-muted-foreground">
          {row.items.map((item) => (
            <li key={item.id} className="flex h-[1.375rem] items-center gap-3">
              <span dir="auto" className="min-w-0 flex-1 truncate" title={item.label}>{item.label}</span>
              <bdi className="shrink-0">{mark}{formatTokens(item.tokens)}</bdi>
            </li>
          ))}
          {row.count > row.items.length ? (
            <li className="flex h-[1.375rem] items-center">{t('contextComposition.largestItems', { shown: row.items.length, total: row.count })}</li>
          ) : null}
        </ul>
      ) : null}
    </>
  );
};

export const ContextContents: React.FC<{ composition: ContextComposition }> = ({ composition }) => {
  const { t } = useI18n();
  const [chosen, setChosen] = React.useState<Selection>(NOTHING);
  const selected = chosen.filter((id) => composition.rows.some((row) => row.id === id));
  const select = (ids: Selection) => setChosen(selected.join() === ids.join() ? NOTHING : ids);
  const mark = composition.estimated ? '~' : '';
  return (
    <>
      <SectionTitle>{t(composition.estimated ? 'contextComposition.section.estimated' : 'contextComposition.section.contents')}</SectionTitle>
      <ContextMap composition={composition} selected={selected} onSelect={select} />
      {(['session', 'setup'] as const).map((group) => {
        const rows = composition.rows.filter((row) => CONTEXT_CATEGORIES[row.id].group === group);
        if (rows.length === 0) return null;
        const tokens = rows.reduce((sum, row) => sum + row.tokens, 0);
        return (
          <section key={group}>
            <SectionTitle end={<bdi className="tabular-nums">{mark}{formatTokens(tokens)}</bdi>}>
              {t(group === 'session' ? 'chat.workStatus.section.session' : 'contextComposition.section.setup')}
            </SectionTitle>
            <div className="oc-tile overflow-hidden rounded-xl py-1">
              {rows.map((row) => (
                <ContextRowItem
                  key={row.id}
                  row={row}
                  share={row.tokens / composition.total}
                  mark={mark}
                  open={selected.length === 1 && selected[0] === row.id}
                  dimmed={selected.length > 0 && !selected.includes(row.id)}
                  onToggle={() => select([row.id])}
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
      <SectionTitle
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
      </SectionTitle>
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
