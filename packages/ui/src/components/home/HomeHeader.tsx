import React from 'react';
import { Icon } from '@/components/icon/Icon';
import type { HomeEditedCount } from '@/lib/home/homeActivity';
import type { HomeCards } from '@/lib/home/homeSections';
import { useI18n } from '@/lib/i18n';
import type { HomeLevel } from '@/stores/useHomeViewStore';
import { HomeLevelSwitch } from './HomeLevels';

export const HomeHeader: React.FC<{
  cards: HomeCards;
  edited: HomeEditedCount;
  onChangeLevel: ((level: HomeLevel) => void) | null;
  onClose: () => void;
}> = ({ cards, edited: { count, atLeast }, onChangeLevel, onClose }) => {
  const { t } = useI18n();
  const asking = cards.needsYou.length;
  const active = cards.active.length;
  const parts = [
    asking > 0 ? t(asking === 1 ? 'home.headline.asksOne' : 'home.headline.asksMany', { count: asking }) : null,
    active > 0 ? t('home.headline.active', { count: active }) : null,
  ].filter((part) => part !== null);
  return (
    <header className="home-header">
      <button
        type="button"
        aria-label={t('home.back')}
        title={t('home.back')}
        onClick={onClose}
        className="oc-control-focus app-region-no-drag -ms-1.5 inline-flex size-7 shrink-0 items-center justify-center self-center rounded-md text-muted-foreground outline-none hover:bg-interactive-hover hover:text-foreground"
      >
        <Icon name="arrow-left" className="size-4" />
      </button>
      <h1 className="shrink-0 text-xl font-semibold leading-[4rem] tabular-nums text-foreground">{parts.join(', ') || t('home.headline.none')}</h1>
      {count > 0 ? (
        <span className="min-w-0 truncate typography-ui-label tabular-nums text-muted-foreground">
          {t(count === 1 && !atLeast ? 'home.headline.filesOne' : 'home.headline.files', { count: atLeast ? `${count}+` : count })}
        </span>
      ) : null}
      <span className="ms-auto flex shrink-0 items-center gap-2 self-center">
        {onChangeLevel ? <HomeLevelSwitch onChange={onChangeLevel} /> : null}
      </span>
    </header>
  );
};
