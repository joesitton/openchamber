import React from 'react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Icon } from '@/components/icon/Icon';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n';
import { RECENT_HOURS, useHomeViewStore, type RecentHours } from '@/stores/useHomeViewStore';

const LABEL = { 2: 'home.recent.hours2', 8: 'home.recent.hours8', 24: 'home.recent.hours24', 168: 'home.recent.days7' } as const satisfies Record<RecentHours, string>;

export const HomeRecentWider: React.FC = () => {
  const { t } = useI18n();
  const recentHours = useHomeViewStore((state) => state.recentHours);
  const wider = RECENT_HOURS.find((hours) => hours > recentHours);
  if (wider === undefined) return null;
  return (
    <Button size="xs" variant="outline" className="app-region-no-drag" onClick={() => useHomeViewStore.getState().setRecentHours(wider)}>
      {t(LABEL[wider])}
    </Button>
  );
};

export const HomeRecentMenu: React.FC = () => {
  const { t } = useI18n();
  const recentHours = useHomeViewStore((state) => state.recentHours);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="xs" variant="ghost" className="app-region-no-drag" aria-label={t('home.recent.aria', { range: t(LABEL[recentHours]) })}>
          {t(LABEL[recentHours])}
          <Icon name="arrow-down-s" className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup
          value={String(recentHours)}
          onValueChange={(value: string) => {
            const hours = RECENT_HOURS.find((entry) => String(entry) === value);
            if (hours) useHomeViewStore.getState().setRecentHours(hours);
          }}
        >
          {RECENT_HOURS.map((hours) => <DropdownMenuRadioItem key={hours} value={String(hours)} closeOnClick>{t(LABEL[hours])}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
