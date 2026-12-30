import React from 'react';

type ReportPresence = (id: string, present: boolean, waiting: boolean) => void;

export const PresenceContext = React.createContext<ReportPresence | null>(null);

export const useReportWorkStatusPresence = (id: string, present: boolean, waiting = false): void => {
  const report = React.useContext(PresenceContext);
  React.useEffect(() => {
    report?.(id, present, waiting);
    return () => report?.(id, false, false);
  }, [id, present, report, waiting]);
};
