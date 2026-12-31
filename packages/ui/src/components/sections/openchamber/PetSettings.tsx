import React from 'react';

import { PetColorOptions, PetKindOptions } from '@/components/chat/pets/PetPicker';
import type { PetSet } from '@/components/chat/pets/petState';
import { SettingsCheckboxRow, SettingsChipGroup, SettingsFieldRow, SettingsSection } from '@/components/sections/shared/SettingsSection';
import { useI18n } from '@/lib/i18n';
import { useUIStore, type PetPosition, type PetSize } from '@/stores/useUIStore';
import { useChipOptions, type ChipOption } from './useChipOptions';

const SIZE_OPTIONS: ChipOption<PetSize>[] = [
  { id: 'small', labelKey: 'settings.openchamber.pets.size.small' },
  { id: 'medium', labelKey: 'settings.openchamber.pets.size.medium' },
  { id: 'large', labelKey: 'settings.openchamber.pets.size.large' },
];

const SET_OPTIONS: ChipOption<PetSet>[] = [
  { id: 'animals', labelKey: 'chat.pets.set.animals' },
  { id: 'plants', labelKey: 'chat.pets.set.plants' },
  { id: 'elementals', labelKey: 'chat.pets.set.elementals' },
  { id: 'mixed', labelKey: 'settings.openchamber.pets.set.mixed' },
];

const POSITION_OPTIONS: ChipOption<PetPosition>[] = [
  { id: 'automatic', labelKey: 'settings.openchamber.pets.position.automatic' },
  { id: 'composer', labelKey: 'settings.openchamber.pets.position.composer' },
  { id: 'left', labelKey: 'settings.openchamber.pets.position.left' },
];

export const PetSettings: React.FC = () => {
  const { t } = useI18n();
  const enabled = useUIStore((state) => state.petsEnabled);
  return (
    <SettingsSection title={t('settings.openchamber.pets.title')}>
      <SettingsCheckboxRow
        checked={enabled}
        onChange={(petsEnabled) => useUIStore.setState({ petsEnabled })}
        label={t('settings.openchamber.pets.show')}
        info={t('settings.openchamber.pets.showInfo')}
        settingsItem="chat.pets-enabled"
      />
      {enabled ? <PetOptions /> : null}
    </SettingsSection>
  );
};

const PetOptions: React.FC = () => {
  const { t } = useI18n();
  const size = useUIStore((state) => state.petSize);
  const position = useUIStore((state) => state.petPosition);
  const set = useUIStore((state) => state.petSet);
  const setOptions = useChipOptions(SET_OPTIONS);
  const sizeOptions = useChipOptions(SIZE_OPTIONS);
  const positionOptions = useChipOptions(POSITION_OPTIONS);
  return (
    <>
      <SettingsFieldRow label={t('chat.pets.pick')} settingsItem="chat.main-pet">
        <PetKindOptions />
      </SettingsFieldRow>
      <SettingsFieldRow label={t('chat.pets.color')} settingsItem="chat.main-pet-color">
        <PetColorOptions />
      </SettingsFieldRow>
      <SettingsFieldRow label={t('settings.openchamber.pets.size')} settingsItem="chat.pet-size">
        <SettingsChipGroup
          value={size}
          options={sizeOptions}
          onChange={(petSize) => useUIStore.setState({ petSize })}
          aria-label={t('settings.openchamber.pets.size')}
        />
      </SettingsFieldRow>
      <SettingsFieldRow
        label={t('settings.openchamber.pets.set')}
        info={t('settings.openchamber.pets.setInfo')}
        settingsItem="chat.pet-set"
      >
        <SettingsChipGroup
          value={set}
          options={setOptions}
          onChange={(petSet) => useUIStore.setState({ petSet })}
          aria-label={t('settings.openchamber.pets.set')}
        />
      </SettingsFieldRow>
      <SettingsFieldRow
        label={t('settings.openchamber.pets.position')}
        info={t('settings.openchamber.pets.positionInfo')}
        settingsItem="chat.pet-position"
      >
        <SettingsChipGroup
          value={position}
          options={positionOptions}
          onChange={(petPosition) => useUIStore.setState({ petPosition })}
          aria-label={t('settings.openchamber.pets.position')}
        />
      </SettingsFieldRow>
    </>
  );
};
