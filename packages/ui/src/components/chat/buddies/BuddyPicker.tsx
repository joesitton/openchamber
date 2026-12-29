import React from 'react';

import { useBuddyStage } from '@/hooks/useBuddyStage';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { BUDDY_COATS, BUDDY_KINDS, type BuddyKind } from './buddyState';

type Styles = React.CSSProperties & Record<`--${string}`, string>;

const OPTION_STYLE: Styles = { '--size': '30px' };
const OPTIONS_CLASS = 'grid w-[204px] max-w-full grid-cols-4 gap-1';
const KIND_KEYS = {
  ghost: 'chat.buddies.kind.ghost',
  cat: 'chat.buddies.kind.cat',
  sprout: 'chat.buddies.kind.sprout',
  bunny: 'chat.buddies.kind.bunny',
  mushroom: 'chat.buddies.kind.mushroom',
  chick: 'chat.buddies.kind.chick',
  frog: 'chat.buddies.kind.frog',
  wisp: 'chat.buddies.kind.wisp',
} as const;

const PickerOption: React.FC<{ kind: BuddyKind; coat: number; label: string; chosen: boolean; onPick: () => void }> = ({ kind, coat, label, chosen, onPick }) => {
  const { hostRef } = useBuddyStage({ look: { kind, coat, hasHat: false }, state: 'rest', hovered: false, watching: false, still: true });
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

export const BuddyKindOptions: React.FC = () => {
  const { t } = useI18n();
  const chosen = useUIStore((state) => state.mainBuddyKind);
  return (
    <div role="group" aria-label={t('chat.buddies.pick')} className={OPTIONS_CLASS}>
      {BUDDY_KINDS.map((kind) => (
        <PickerOption
          key={kind}
          kind={kind}
          coat={0}
          label={t(KIND_KEYS[kind])}
          chosen={kind === chosen}
          onPick={() => kind !== chosen && useUIStore.setState({ mainBuddyKind: kind, mainBuddyCoat: 'first' })}
        />
      ))}
    </div>
  );
};

export const BuddyColorOptions: React.FC = () => {
  const { t } = useI18n();
  const kind = useUIStore((state) => state.mainBuddyKind);
  const chosen = useUIStore((state) => state.mainBuddyCoat);
  return (
    <div role="group" aria-label={t('chat.buddies.color')} className={OPTIONS_CLASS}>
      {BUDDY_COATS.map((coat, index) => (
        <PickerOption
          key={coat}
          kind={kind}
          coat={index}
          label={t('chat.buddies.colorNumber', { number: index + 1 })}
          chosen={coat === chosen}
          onPick={() => useUIStore.setState({ mainBuddyCoat: coat })}
        />
      ))}
    </div>
  );
};

export const BuddyPicker: React.FC = () => {
  const { t } = useI18n();
  return (
    <div data-buddy-picker>
      <h3 className="mb-1.5 typography-ui-label font-semibold">{t('chat.buddies.pick')}</h3>
      <BuddyKindOptions />
      <h3 className="mb-1.5 mt-2.5 typography-ui-label font-semibold">{t('chat.buddies.color')}</h3>
      <BuddyColorOptions />
    </div>
  );
};
