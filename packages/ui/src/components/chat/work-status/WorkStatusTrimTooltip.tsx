import React from 'react';
import { formatTokens } from '@/components/layout/contextFormat';
import { lastTrimDay } from '@/components/layout/trimDay';
import { useI18n } from '@/lib/i18n';
import type { MagicContextTrim } from '@/lib/magicContext';
import type { SessionContextReport } from '@/lib/opencode/session-context-report';
import { formatDateTimeForPreference, formatTimeForPreference } from '@/lib/timeFormat';
import { useUIStore } from '@/stores/useUIStore';

export const WorkStatusTrimTooltip: React.FC<{
  limit: number;
  used: number;
  trims: readonly MagicContextTrim[];
  report: Pick<SessionContextReport, 'requests' | 'allRequests'> | null;
}> = ({ limit, used, trims, report }) => {
  const { t } = useI18n();
  const timeFormatPreference = useUIStore((state) => state.timeFormatPreference);
  const [now] = React.useState(() => Date.now());
  const day = report && lastTrimDay(report.requests, report.allRequests, trims, now);
  const last = day?.trims.at(-1);
  const time = last && (day?.isToday
    ? formatTimeForPreference(last.at, timeFormatPreference)
    : formatDateTimeForPreference(last.at, timeFormatPreference, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
  return (
    <span className="flex flex-col gap-0.5 tabular-nums">
      <span>
        {used < limit
          ? t('contextComposition.trims.limitLeft', { tokens: formatTokens(limit), left: formatTokens(limit - used) })
          : t('contextComposition.trims.limit', { tokens: formatTokens(limit) })}
      </span>
      {time ? (
        <span className="text-muted-foreground">
          {t('contextComposition.trims.last', { time })}
          {day?.isToday && day.isWhole ? ` · ${t('contextComposition.trims.todayCount', { count: day.trims.length })}` : null}
        </span>
      ) : null}
    </span>
  );
};
