import React from 'react';

import { BackgroundWorkButton } from '@/components/chat/components/BackgroundWorkButton';
import { Icon } from '@/components/icon/Icon';
import { useBackgroundSessionWork, useHeldWork } from '@/hooks/useBackgroundSessionWork';

export const HeldLaptop: React.FC<{ onHold: (isHeld: boolean) => void }> = ({ onHold }) => {
  const isHeld = useHeldWork(onHold);
  const backgroundWork = useBackgroundSessionWork();
  if (!isHeld) return null;
  return (
    <span className="oc-held-laptop">
      <BackgroundWorkButton onClick={backgroundWork} className="group pointer-events-auto relative size-full rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]">
        <span className="oc-held-laptop-badge"><Icon name="arrow-down" /></span>
      </BackgroundWorkButton>
    </span>
  );
};
