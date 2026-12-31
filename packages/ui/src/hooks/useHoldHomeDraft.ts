import React from 'react';
import { holdHomeDraft } from '@/lib/home/homeDraft';
import { useLatestRef } from './useLatestRef';

export function useHoldHomeDraft(onSent: (sessionId: string) => void): void {
  const onSentRef = useLatestRef(onSent);
  React.useLayoutEffect(() => holdHomeDraft((id) => onSentRef.current(id)), [onSentRef]);
}
