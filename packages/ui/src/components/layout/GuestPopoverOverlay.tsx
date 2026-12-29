import React from 'react';

import { Button } from '@/components/ui/button';
import { GuestPopoverVisibleContext, type GuestPopoverPhase } from '@/hooks/useGuestPopoverOpening';
import { useI18n } from '@/lib/i18n';
import type { GuestPopoverPosition } from '@/lib/guests/popovers';
import { GuestPopover } from './GuestPopover';
import { GuestPopoverSheet } from './GuestPopoverSheet';

type GuestPopoverOverlayProps = {
  sheet: boolean;
  position: GuestPopoverPosition;
  height: number;
  focused: boolean;
  label: string;
  ownerFrame: HTMLElement | null;
  onClose: (reason: 'escape' | 'outside') => void;
  onEnter: () => void;
  onLeave: () => void;
  onOutsideHover: () => void;
  children: React.ReactNode;
};

export const GuestPopoverOverlay: React.FC<GuestPopoverOverlayProps> = ({ sheet, height, onClose, children, ...popover }) => {
  const [visible, setVisible] = React.useState(false);
  const show = React.useCallback(() => setVisible(true), []);
  const content = <GuestPopoverVisibleContext.Provider value={show}>{children}</GuestPopoverVisibleContext.Provider>;
  return sheet ? (
    <GuestPopoverSheet height={height} label={popover.label} ownerFrame={popover.ownerFrame} onClose={() => onClose('outside')}>
      {content}
    </GuestPopoverSheet>
  ) : (
    <GuestPopover {...popover} unseen={!visible} onClose={onClose}>{content}</GuestPopover>
  );
};

export const GuestPopoverCover: React.FC<{ phase: GuestPopoverPhase; focused: boolean; onRetry: () => void }> = ({ phase, focused, onRetry }) => {
  const { t } = useI18n();
  if (phase === 'unseen' || phase === 'drawn') return null;
  return (
    <div role="status" data-guest-popover-cover className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--surface-elevated)] px-6 text-center text-sm text-muted-foreground">
      {phase === 'failed' ? t('contextPanel.plugin.loadFailed') : t('common.loading')}
      {phase === 'failed' ? <Button type="button" variant="outline" size="sm" autoFocus={focused} onClick={onRetry}>{t('terminalView.actions.tryAgain')}</Button> : null}
    </div>
  );
};
