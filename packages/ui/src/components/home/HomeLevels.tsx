import React from 'react';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { useSidewaysWheel } from '@/hooks/useSidewaysWheel';
import { pickRowCards, type HomeCards, type HomeEntry } from '@/lib/home/homeSections';
import { useI18n, type I18nKey } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import type { SessionWords } from '@/lib/sessionCard/words';
import { cn } from '@/lib/utils';
import { useHomeViewStore, type HomeLevel } from '@/stores/useHomeViewStore';
import { HomeCard } from './HomeCard';
import { HomeFlow } from './HomeFlow';
import { homeFlowKey } from './homeFlowKey';
import { HomeRecentMenu, HomeRecentWider } from './HomeRecentMenu';
import type { CardTranscript } from './HomeTranscript';
import { HomeWideCard } from './HomeWideCard';

type HomeLevelProps = {
  cards: HomeCards;
  askedIn: (sessionId: string) => string | null;
  words: ReadonlyMap<string, SessionWords>;
  failed: ReadonlySet<string>;
  litId: string | null;
  placeOf: (session: Session) => string;
  onOpen: (session: Session) => void;
};

const useCardProps = ({ askedIn, words, failed, litId, placeOf, onOpen }: HomeLevelProps) => (card: HomeEntry) => ({
  card,
  place: placeOf(card.session),
  asked: askedIn(card.session.id),
  words: words.get(card.session.id),
  hasFailedRead: failed.has(card.session.id),
  lit: litId === card.session.id,
  onOpen,
});

export const HomeOverview: React.FC<HomeLevelProps> = (props) => {
  const { t } = useI18n();
  const { cards } = props;
  const cardProps = useCardProps(props);
  const columnRef = React.useRef<HTMLDivElement>(null);
  const getColumn = React.useCallback(() => columnRef.current, []);
  const sections: readonly (readonly HomeEntry[])[] = [cards.needsYou, cards.active, cards.recent];
  const order = sections.flatMap((entries, index) => (
    entries.length === 0 && entries !== cards.recent ? [] : [`section ${index}`, ...entries.map(({ session }) => session.id)]
  ));
  const group = (caption: I18nKey, entries: readonly HomeEntry[], extra?: { asksYou?: boolean; menu?: React.ReactNode; empty?: string }) => (
    entries.length === 0 && !extra?.empty ? null : (
      <section>
        <div {...homeFlowKey(`section ${sections.indexOf(entries)}`)} className="mb-2 flex h-6 items-center justify-between gap-2">
          <h2 className={cn('flex gap-1.5 typography-ui-label font-medium', extra?.asksYou ? 'text-status-warning' : 'text-muted-foreground')}>
            {t(caption)}
            <span className="font-normal tabular-nums opacity-75">{entries.length}</span>
          </h2>
          {extra?.menu}
        </div>
        {entries.length === 0 ? <p className="flex flex-wrap items-center gap-3 typography-ui-label text-muted-foreground">{extra?.empty}<HomeRecentWider /></p> : (
          <div className="home-cards">{entries.map((card) => <HomeCard key={card.session.id} {...cardProps(card)} />)}</div>
        )}
      </section>
    )
  );
  return (
    <ScrollableOverlay outerClassName="overlay-scrollbar-wrapper--no-gutter h-full" className="pb-4" disableHorizontal useScrollShadow scrollShadowSize={72}>
      <div ref={columnRef} className="home-column relative flex flex-col gap-6">
        <HomeFlow order={order} root={getColumn}>
          {group('overview.section.waiting', cards.needsYou, { asksYou: true })}
          {group('home.section.active', cards.active)}
          {group('home.section.recent', cards.recent, { menu: <HomeRecentMenu />, empty: t('home.recent.empty') })}
        </HomeFlow>
      </div>
    </ScrollableOverlay>
  );
};

export const HomeCardRow: React.FC<HomeLevelProps & { onOpenFull: (session: Session) => void; Transcript: CardTranscript }> = ({ onOpenFull, Transcript, ...props }) => {
  const { t } = useI18n();
  const cardProps = useCardProps(props);
  const wheelRef = useSidewaysWheel();
  const rowRef = React.useRef<HTMLElement | null>(null);
  const getRow = React.useCallback(() => rowRef.current, []);
  const setRow = React.useCallback((row: HTMLElement | null) => {
    rowRef.current = row;
    return wheelRef(row);
  }, [wheelRef]);
  const entries = pickRowCards(props.cards);
  if (entries.length === 0) return <p className="home-column typography-ui-label text-muted-foreground">{t('home.recent.empty')}</p>;
  return (
    <div className="home-row-frame">
      <div ref={setRow} className="home-row relative scrollbar-hidden" data-count={Math.min(entries.length, 3)}>
        <HomeFlow order={entries.map(({ session }) => session.id)} root={getRow}>
          {entries.map((card) => <HomeWideCard key={card.session.id} {...cardProps(card)} onOpenFull={onOpenFull} Transcript={Transcript} />)}
        </HomeFlow>
      </div>
    </div>
  );
};

const LEVELS = [{ id: 'overview', label: 'home.level.overview' }, { id: 'cards', label: 'home.level.cards' }] as const;

export const HomeLevelSwitch: React.FC<{ onChange: (level: HomeLevel) => void }> = ({ onChange }) => {
  const { t } = useI18n();
  const level = useHomeViewStore((state) => state.level);
  return (
    <div role="group" aria-label={t('home.level.label')} className="flex items-center gap-0.5 typography-ui-label">
      {LEVELS.map(({ id, label }, index) => (
        <React.Fragment key={id}>
          {index > 0 ? <span aria-hidden="true" className="text-muted-foreground/60">/</span> : null}
          <button
            type="button"
            aria-pressed={level === id}
            className="oc-control-focus app-region-no-drag h-7 cursor-pointer rounded-sm px-1 text-muted-foreground outline-none transition-colors hover:text-foreground aria-pressed:text-foreground"
            onClick={() => onChange(id)}
          >
            {t(label)}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};
