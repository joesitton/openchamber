import React from 'react';
import { Icon } from '@/components/icon/Icon';
import type { IconName } from '@/components/icon/icons';
import { HoverTooltip } from '@/components/ui/row-tooltip';
import { useI18n } from '@/lib/i18n';
import type { ContextCategoryId } from '@/lib/opencode/session-context-report';
import { cn } from '@/lib/utils';
import { CONTEXT_CATEGORIES } from './contextCategories';
import { layoutMap, type ContextComposition, type ContextMapTile, type TileBox } from './contextComposition';
import { formatNumber, formatShare, formatTokens } from './contextFormat';
import { layoutParts, splitRows, zoomBox, type ContextPart } from './contextParts';
import { ContextSectionTitle } from './ContextSectionTitle';
import { useShellKindLabel } from './useShellKindLabel';

type FaceStyle = React.CSSProperties & Record<`--${string}`, string>;
type Face = { label: string; icon: IconName; color: string };

const MUTED = 'var(--muted-foreground)';
const FACE_CLASS = 'oc-control-focus absolute inset-px rounded-[5px] text-start';

const place = ({ left, top, width, height }: TileBox): React.CSSProperties => (
  { insetInlineStart: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }
);

const TileFace: React.FC<Face & { share: string; tokens: string; lit: boolean }> = ({ label, icon, color, share, tokens, lit }) => {
  const fill: FaceStyle = { '--tile': color };
  return (
    <span
      className={cn(
        '[container-type:size] flex size-full flex-col justify-between overflow-hidden rounded-[5px]',
        lit ? 'bg-[color-mix(in_srgb,var(--tile)_36%,transparent)]' : 'bg-[color-mix(in_srgb,var(--tile)_16%,transparent)]',
      )}
      style={fill}
    >
      <span className="flex size-full items-center justify-center text-muted-foreground @min-[4rem]:hidden">
        <Icon name={icon} className="size-3.5 [@container(max-height:1rem)]:hidden" />
      </span>
      <span dir="auto" className="hidden min-w-0 truncate px-2 pt-1.5 text-[0.6875rem] leading-4 text-foreground @min-[4rem]:block">{label}</span>
      <span className="hidden min-w-0 items-baseline gap-1.5 truncate px-2 pb-1.5 tabular-nums @min-[4rem]:flex [@container(max-height:2.5rem)]:!hidden">
        <span className="typography-ui-label font-medium text-foreground"><bdi>{share}</bdi></span>
        <span className="hidden text-[0.6875rem] text-muted-foreground @min-[6rem]:inline"><bdi>{tokens}</bdi></span>
      </span>
    </span>
  );
};

type Props = {
  composition: ContextComposition;
  selected: readonly ContextCategoryId[];
  onSelect: (ids: readonly ContextCategoryId[]) => void;
  pickedParts: ReadonlySet<string>;
  onPickPart: (part: ContextPart) => void;
  hot: readonly string[];
  onHot: (ids: readonly string[]) => void;
};

const NOTHING: readonly never[] = [];
const keyOf = (tile: ContextMapTile): string => tile.ids.join();

export const ContextMap: React.FC<Props> = ({ composition, selected, onSelect, pickedParts, onPickPart, hot, onHot }) => {
  const { t } = useI18n();
  const shellKindLabel = useShellKindLabel();
  const mapRef = React.useRef<HTMLDivElement>(null);
  const tiles = React.useMemo(() => layoutMap(composition.rows), [composition.rows]);
  const mark = composition.estimated ? '~' : '';
  const selectedKey = selected.join();
  const parts = React.useMemo(() => {
    const ids = selectedKey.split(',');
    return layoutParts(splitRows(composition.rows.filter((row) => ids.includes(row.id))));
  }, [composition.rows, selectedKey]);
  const openTile = selected.length > 0 && parts.length > 0 ? tiles.find((tile) => selected.every((id) => tile.ids.includes(id))) : undefined;
  const openKey = openTile ? keyOf(openTile) : null;
  const [inner, setInner] = React.useState<{ key: string; parts: typeof parts } | null>(null);
  if (openKey !== null && (inner?.key !== openKey || inner.parts !== parts)) setInner({ key: openKey, parts });

  const sizeOf = (tokens: number) => ({ share: `${mark}${formatShare(tokens / composition.total)}`, tokens: `${mark}${formatTokens(tokens)}` });
  const faceOf = (tile: ContextMapTile): Face => {
    if (tile.ids.length > 1) return { label: t('contextComposition.category.other'), icon: 'more', color: MUTED };
    const { labelKey, icon, color } = CONTEXT_CATEGORIES[tile.ids[0]];
    return { label: t(labelKey), icon, color };
  };
  const partFace = (part: ContextPart, whole: Face): Face => {
    switch (part.type) {
      case 'category': {
        const { labelKey, icon, color } = CONTEXT_CATEGORIES[part.category];
        return { label: t(labelKey), icon, color };
      }
      case 'kind': return { ...whole, label: shellKindLabel(part.kind) };
      case 'rest': return { label: t('contextComposition.part.rest', { count: formatNumber(part.count) }), icon: 'more', color: MUTED };
      default: return { ...whole, label: part.label };
    }
  };
  const canOpen = (part: ContextPart): boolean => {
    switch (part.type) {
      case 'category': return composition.rows.some((row) => row.id === part.category && row.items.length > 0);
      case 'entry': return part.opens;
      default: return part.type === 'kind';
    }
  };
  const go = (ids: readonly ContextCategoryId[]) => {
    onHot(NOTHING);
    onSelect(ids);
    mapRef.current?.focus({ preventScroll: true });
  };
  const title = t(composition.estimated ? 'contextComposition.section.estimated' : 'contextComposition.section.contents');
  const single = selected.length === 1 ? CONTEXT_CATEGORIES[selected[0]] : null;

  return (
    <div
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !openTile) return;
        event.stopPropagation();
        go(NOTHING);
      }}
    >
      <ContextSectionTitle>
        {openTile ? (
          <>
            <button type="button" className="oc-control-focus rounded hover:text-foreground" onClick={() => go(NOTHING)}>{title}</button>
            <span aria-hidden className="mx-1.5">/</span>
            <span className="font-medium text-foreground">{t(single ? single.labelKey : 'contextComposition.category.other')}</span>
          </>
        ) : title}
      </ContextSectionTitle>
      <div className="oc-tile rounded-xl p-1.5">
        <div ref={mapRef} tabIndex={-1} className="relative h-36 overflow-hidden rounded-[5px] outline-none" onPointerLeave={() => onHot(NOTHING)}>
          {tiles.map((tile) => {
            const key = keyOf(tile);
            const open = key === openKey;
            const face = faceOf(tile);
            const size = sizeOf(tile.tokens);
            const chosen = tile.ids.some((id) => selected.includes(id));
            return (
              <div
                key={key}
                className="absolute transition-[inset-inline-start,top,width,height] duration-(--oc-motion-layout-duration) ease-(--oc-motion-layout-easing) motion-reduce:transition-none"
                style={place(openTile ? zoomBox(tile, openTile) : tile)}
              >
                <div inert={openTile !== undefined} className={cn('absolute inset-0 transition-opacity duration-150 ease-out motion-reduce:transition-none', open && 'opacity-0')}>
                  <HoverTooltip label={`${face.label} · ${size.tokens} (${size.share})`}>
                    <button
                      type="button"
                      aria-label={`${face.label}, ${size.tokens}, ${size.share}`}
                      aria-pressed={chosen}
                      onPointerEnter={() => onHot(tile.ids)}
                      onClick={() => go(tile.ids)}
                      className={FACE_CLASS}
                    >
                      <TileFace {...face} {...size} lit={chosen || tile.ids.some((id) => hot.includes(id))} />
                    </button>
                  </HoverTooltip>
                </div>
                {inner?.key === key ? (
                  <div inert={!open} className={cn('absolute inset-0 transition-opacity duration-150 ease-out starting:opacity-0 motion-reduce:transition-none', !open && 'opacity-0')}>
                    {inner.parts.map((part) => {
                      const look = partFace(part, face);
                      const partSize = sizeOf(part.tokens);
                      const picked = pickedParts.has(part.id);
                      const content = <TileFace {...look} {...partSize} lit={picked || hot.includes(part.id)} />;
                      return (
                        <div key={part.id} className="absolute" style={place(part)}>
                          <HoverTooltip label={`${look.label} · ${partSize.tokens} (${partSize.share})`}>
                            {!canOpen(part) ? (
                              <div className={FACE_CLASS} onPointerEnter={() => onHot(part.type === 'rest' ? NOTHING : [part.id])}>{content}</div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`${look.label}, ${partSize.tokens}, ${partSize.share}`}
                                aria-pressed={picked}
                                onPointerEnter={() => onHot([part.id])}
                                onClick={() => (part.type === 'category' ? go([part.category]) : onPickPart(part))}
                                className={FACE_CLASS}
                              >
                                {content}
                              </button>
                            )}
                          </HoverTooltip>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
