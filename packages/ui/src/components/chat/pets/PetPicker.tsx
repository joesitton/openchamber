import React from 'react';

import { usePetStage } from '@/hooks/usePetStage';
import { useI18n, type I18nKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { PET_COATS, PET_SETS, type PetKind } from './petState';

type Styles = React.CSSProperties & Record<`--${string}`, string>;

const OPTION_STYLE: Styles = { '--size': '30px' };
const OPTIONS_CLASS = 'grid w-[256px] max-w-full grid-cols-5 gap-1';
const KIND_KEYS = {
  ghost: 'chat.pets.kind.ghost',
  cat: 'chat.pets.kind.cat',
  sprout: 'chat.pets.kind.sprout',
  bunny: 'chat.pets.kind.bunny',
  mushroom: 'chat.pets.kind.mushroom',
  chick: 'chat.pets.kind.chick',
  frog: 'chat.pets.kind.frog',
  wisp: 'chat.pets.kind.wisp',
  penguin: 'chat.pets.kind.penguin',
  axolotl: 'chat.pets.kind.axolotl',
  hammerhead: 'chat.pets.kind.hammerhead',
  alligator: 'chat.pets.kind.alligator',
  dog: 'chat.pets.kind.dog',
  cactus: 'chat.pets.kind.cactus',
  monstera: 'chat.pets.kind.monstera',
  snakePlant: 'chat.pets.kind.snakePlant',
  succulent: 'chat.pets.kind.succulent',
  bonsai: 'chat.pets.kind.bonsai',
  droplet: 'chat.pets.kind.droplet',
  cloud: 'chat.pets.kind.cloud',
  pebble: 'chat.pets.kind.pebble',
  iceCube: 'chat.pets.kind.iceCube',
  spark: 'chat.pets.kind.spark',
} as const satisfies Record<PetKind, I18nKey>;
const PICKER_GROUPS = [
  { kinds: PET_SETS.animals, labelKey: 'chat.pets.set.animals' },
  { kinds: PET_SETS.plants, labelKey: 'chat.pets.set.plants' },
  { kinds: PET_SETS.elementals, labelKey: 'chat.pets.set.elementals' },
] as const;

const PickerOption: React.FC<{ kind: PetKind; coat: number; label: string; chosen: boolean; onPick: () => void }> = ({ kind, coat, label, chosen, onPick }) => {
  const { hostRef } = usePetStage({ look: { kind, coat, hasHat: false }, state: 'rest', hovered: false, watching: false, still: true });
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={chosen}
      title={label}
      onClick={onPick}
      style={OPTION_STYLE}
      className={cn(
        'grid h-12 place-items-center rounded-[10px] outline-none hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]',
        chosen && 'bg-interactive-hover shadow-[inset_0_0_0_2px_var(--primary-base)]',
      )}
    >
      <span ref={hostRef} aria-hidden />
    </button>
  );
};

export const PetKindOptions: React.FC = () => {
  const { t } = useI18n();
  const chosen = useUIStore((state) => state.mainPetKind);
  return (
    <div role="group" aria-label={t('chat.pets.pick')} className="grid gap-1.5">
      {PICKER_GROUPS.map(({ kinds, labelKey }) => (
        <div key={labelKey} role="group" aria-label={t(labelKey)}>
          <div aria-hidden className="mb-0.5 typography-meta text-muted-foreground">{t(labelKey)}</div>
          <div className={OPTIONS_CLASS}>
            {kinds.map((kind) => (
              <PickerOption
                key={kind}
                kind={kind}
                coat={0}
                label={t(KIND_KEYS[kind])}
                chosen={kind === chosen}
                onPick={() => kind !== chosen && useUIStore.setState({ mainPetKind: kind, mainPetCoat: 'first' })}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export const PetColorOptions: React.FC = () => {
  const { t } = useI18n();
  const kind = useUIStore((state) => state.mainPetKind);
  const chosen = useUIStore((state) => state.mainPetCoat);
  return (
    <div role="group" aria-label={t('chat.pets.color')} className={OPTIONS_CLASS}>
      {PET_COATS.map((coat, index) => (
        <PickerOption
          key={coat}
          kind={kind}
          coat={index}
          label={t('chat.pets.colorNumber', { number: index + 1 })}
          chosen={coat === chosen}
          onPick={() => useUIStore.setState({ mainPetCoat: coat })}
        />
      ))}
    </div>
  );
};

export const PetPicker: React.FC = () => {
  const { t } = useI18n();
  return (
    <div data-pet-picker>
      <h3 className="mb-1.5 typography-ui-label font-semibold">{t('chat.pets.pick')}</h3>
      <PetKindOptions />
      <h3 className="mb-1.5 mt-2.5 typography-ui-label font-semibold">{t('chat.pets.color')}</h3>
      <PetColorOptions />
    </div>
  );
};
