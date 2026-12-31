import React from 'react';
import { centerSessionPlan } from '@/components/session-card/sessionPlanMotion';

export const useCurrentTaskInView = (timelineRef: React.RefObject<HTMLElement | null>, isOpen: boolean, position: number): void => {
  React.useEffect(() => {
    if (isOpen && timelineRef.current) centerSessionPlan(timelineRef.current, 'smooth');
  }, [timelineRef, isOpen, position]);
};
