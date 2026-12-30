import React from 'react';
import { Icon } from '@/components/icon/Icon';
import type { I18nKey } from '@/lib/i18n';
import { openOverview, toggleHome } from '@/lib/paletteCommands';
import type { ShortcutActionId } from '@/lib/shortcuts';

type PageCommand = {
  id: string;
  title: string;
  icon: React.ReactNode;
  shortcutId: ShortcutActionId;
  searchText: string;
  secondary?: true;
  onSelect: () => void;
};

export const pageCommands = (
  t: (key: I18nKey) => string,
  run: (fn: () => void | boolean) => () => void,
  available: { home: boolean; overview: boolean },
): PageCommand[] => {
  const commands: PageCommand[] = [];
  if (available.home) {
    commands.push({
      id: 'open-home',
      title: t('home.title'),
      icon: <Icon name="home" className="me-2 h-4 w-4" />,
      shortcutId: 'toggle_home',
      searchText: t('home.title'),
      onSelect: run(toggleHome),
    });
  }
  if (available.overview) {
    commands.push({
      id: 'open-overview',
      secondary: true,
      title: t('overview.title'),
      icon: <Icon name="compass-3" className="me-2 h-4 w-4" />,
      shortcutId: 'open_overview',
      searchText: t('overview.title'),
      onSelect: run(openOverview),
    });
  }
  return commands;
};
