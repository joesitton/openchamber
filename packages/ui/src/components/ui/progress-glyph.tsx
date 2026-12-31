import React from 'react';

import { iconSpriteData } from '@/components/icon/sprite';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { cn } from '@/lib/utils';

const PULSE = /\bd="([^"]+)"/.exec(iconSpriteData.pulse)?.[1];

// external: #9414 Chromium keeps a transform animation on an SVG element off the compositor while the page is zoomed or the display is scaled,
// so the part that moves is an HTML box with its own svg.
export const ProgressGlyph: React.FC<{ className?: string }> = ({ className }) => {
  const paused = React.useContext(ClockPausedContext);
  return (
    <span
      className={cn('relative block size-3 shrink-0', className)}
      data-progress-glyph=""
      data-paused={paused ? '' : undefined}
      aria-hidden="true"
    >
      <span className="absolute inset-0 oc-glyph-beat">
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-full"><path d={PULSE} /></svg>
      </span>
    </span>
  );
};
