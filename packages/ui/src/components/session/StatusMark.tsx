import React from 'react';

import { Icon } from '@/components/icon/Icon';
import type { IconName } from '@/components/icon/icons';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { cn } from '@/lib/utils';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSessionWorkMotion } from '@/sync/session-work-motion';

type StatusMarkProps = {
  name: IconName;
  sessionId?: string | null;
  className?: string;
  style?: React.CSSProperties;
  'aria-label'?: string;
};

const WorkingGrid: React.FC<Omit<StatusMarkProps, 'name'>> = ({ sessionId, className, ...rest }) => (
  <span
    {...rest}
    className={cn('block', className)}
    data-working-mark={useSessionWorkMotion(sessionId)}
    role={rest['aria-label'] ? 'img' : undefined}
    aria-hidden={rest['aria-label'] ? undefined : true}
  />
);

export const StatusMark: React.FC<StatusMarkProps> = ({ name, sessionId, className, ...rest }) => {
  const animated = useSessionDisplayStore((state) => state.animatedActivityIndicators);
  const paused = React.useContext(ClockPausedContext);
  const size = cn('size-3.5 shrink-0', className);
  if (name === 'status-working' && animated && !paused) {
    return <WorkingGrid sessionId={sessionId} className={size} {...rest} />;
  }
  const announced = rest['aria-label'] ? { role: 'img', 'aria-hidden': undefined } : undefined;
  return <Icon name={name} className={cn(size, name === 'status-job' && 'animate-spin')} {...rest} {...announced} />;
};
