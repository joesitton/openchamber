import React from 'react';
import { Popover } from '@base-ui/react/popover';

type Props = {
  label: string;
  chat: HTMLElement | null;
  anchor?: React.RefObject<HTMLElement | null>;
  sideOffset: Popover.Positioner.Props['sideOffset'];
  besideComposerHeight?: number;
  children: React.ReactNode;
};

export const PetPopup: React.FC<Props> = ({ label, chat, anchor, sideOffset, besideComposerHeight, children }) => {
  const beside = besideComposerHeight !== undefined;
  return (
    <Popover.Portal>
      <Popover.Positioner
        anchor={anchor}
        side={beside ? 'inline-end' : 'top'}
        align="center"
        sideOffset={sideOffset}
        arrowPadding={24}
        sticky={beside}
        collisionBoundary={chat ?? undefined}
        collisionPadding={{ top: 8, left: 8, right: 8, bottom: (besideComposerHeight ?? 0) + 8 }}
        className="app-region-no-drag z-50"
      >
        <Popover.Popup
          initialFocus={false}
          aria-label={label}
          className="oc-pet-bubble w-[304px] has-[[data-pet-report]]:w-[480px] has-[[data-laptop-details]]:w-[400px] has-[[data-pet-picker]]:w-[284px] max-w-[min(calc(100vw-1rem),var(--available-width))] rounded-[14px] px-3.5 py-3 text-foreground outline-none"
        >
          <Popover.Arrow className="oc-pet-bubble-arrow" />
          {children}
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  );
};
