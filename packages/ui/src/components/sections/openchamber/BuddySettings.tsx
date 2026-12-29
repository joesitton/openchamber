import React from 'react';

import { BuddyColorOptions, BuddyKindOptions } from '@/components/chat/buddies/BuddyPicker';
import { SettingsChipGroup, SettingsFieldRow, SettingsSection } from '@/components/sections/shared/SettingsSection';
import { useI18n } from '@/lib/i18n';
import { useUIStore, type BuddyPosition, type BuddySize } from '@/stores/useUIStore';
import { useChipOptions, type ChipOption } from './useChipOptions';

const SIZE_OPTIONS: ChipOption<BuddySize>[] = [
  { id: 'small', labelKey: 'settings.openchamber.buddies.size.small' },
  { id: 'medium', labelKey: 'settings.openchamber.buddies.size.medium' },
  { id: 'large', labelKey: 'settings.openchamber.buddies.size.large' },
];

const POSITION_OPTIONS: ChipOption<BuddyPosition>[] = [
  { id: 'automatic', labelKey: 'settings.openchamber.buddies.position.automatic' },
  { id: 'composer', labelKey: 'settings.openchamber.buddies.position.composer' },
  { id: 'left', labelKey: 'settings.openchamber.buddies.position.left' },
];

export const BuddySettings: React.FC = () => {
  const { t } = useI18n();
  const size = useUIStore((state) => state.buddySize);
  const position = useUIStore((state) => state.buddyPosition);
  const sizeOptions = useChipOptions(SIZE_OPTIONS);
  const positionOptions = useChipOptions(POSITION_OPTIONS);
  return (
    <SettingsSection title={t('settings.openchamber.buddies.title')}>
      <SettingsFieldRow label={t('chat.buddies.pick')} settingsItem="chat.main-buddy">
        <BuddyKindOptions />
      </SettingsFieldRow>
      <SettingsFieldRow label={t('chat.buddies.color')} settingsItem="chat.main-buddy-color">
        <BuddyColorOptions />
      </SettingsFieldRow>
      <SettingsFieldRow label={t('settings.openchamber.buddies.size')} settingsItem="chat.buddy-size">
        <SettingsChipGroup
          value={size}
          options={sizeOptions}
          onChange={(buddySize) => useUIStore.setState({ buddySize })}
          aria-label={t('settings.openchamber.buddies.size')}
        />
      </SettingsFieldRow>
      <SettingsFieldRow
        label={t('settings.openchamber.buddies.position')}
        info={t('settings.openchamber.buddies.positionInfo')}
        settingsItem="chat.buddy-position"
      >
        <SettingsChipGroup
          value={position}
          options={positionOptions}
          onChange={(buddyPosition) => useUIStore.setState({ buddyPosition })}
          aria-label={t('settings.openchamber.buddies.position')}
        />
      </SettingsFieldRow>
    </SettingsSection>
  );
};
