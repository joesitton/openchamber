import React from 'react';
import { PresenceContext } from './presenceContext';

export const WorkStatusPresenceProvider: React.FC<{
  onChange: (count: number, waiting: boolean) => void;
  children: React.ReactNode;
}> = ({ onChange, children }) => {
  const presentRef = React.useRef(new Set<string>());
  const waitingRef = React.useRef(new Set<string>());

  const report = React.useCallback((id: string, present: boolean, waiting: boolean) => {
    if (present) presentRef.current.add(id);
    else presentRef.current.delete(id);
    if (waiting) waitingRef.current.add(id);
    else waitingRef.current.delete(id);
    onChange(presentRef.current.size, waitingRef.current.size > 0);
  }, [onChange]);

  return <PresenceContext.Provider value={report}>{children}</PresenceContext.Provider>;
};
