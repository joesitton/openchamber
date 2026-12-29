import React from 'react';
import { barSlideStyle } from '@/lib/motion/barSlide';
import { clampPercent, resolveUsageTone } from '@/lib/quota';

interface UsageProgressBarProps {
  percent: number | null;
  tonePercent?: number | null;
}

export const UsageProgressBar: React.FC<UsageProgressBarProps> = ({
  percent,
  tonePercent,
}) => {
  const clamped = clampPercent(percent) ?? 0;
  const tone = resolveUsageTone(tonePercent ?? percent);

  const fillStyle = tone === 'critical'
    ? { backgroundColor: 'var(--status-error)' }
    : tone === 'warn'
      ? { backgroundColor: 'var(--status-warning)' }
      : { backgroundColor: 'var(--status-success)' };

  return (
    <div className="relative h-1.5 rounded-full bg-[var(--interactive-border)] overflow-hidden">
      <div
        className="oc-bar-slide h-full"
        style={barSlideStyle(clamped / 100, fillStyle)}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  );
};
