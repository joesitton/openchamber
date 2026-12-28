import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { SettingsCardSearch } from '@/components/sections/shared/SettingsCards';
import { SettingsChipGroup, SettingsSection } from '@/components/sections/shared/SettingsSection';
import type { ForkChange } from '@/lib/fork/forkBuild';
import { changesByMonth, matchingChanges, newestFirst, VISIBLE_CHANGES, type ChangeFilter } from '@/lib/fork/forkChanges';
import { useForkText } from '@/lib/fork/forkText';
import { formatForkMonth } from '@/lib/fork/formatForkDate';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const ChangeRow: React.FC<{ change: ForkChange }> = ({ change }) => {
  const [open, setOpen] = React.useState(false);
  const detailsId = React.useId();
  return (
    <li className={cn('rounded-[var(--oc-radius-tile)] oc-tile-hover', open && 'oc-tile')}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        onClick={() => setOpen(!open)}
        className="oc-control-focus flex w-full items-start gap-1.5 rounded-[var(--oc-radius-tile)] px-2 py-1.5 text-start outline-none"
      >
        <span className="flex h-[1lh] shrink-0 items-center typography-ui-label text-muted-foreground">
          <Icon name="arrow-right-s" className={cn('size-3.5 transition-transform motion-reduce:transition-none', open && 'rotate-90 rtl:-rotate-90')} />
        </span>
        <span className={cn('min-w-0 flex-1 typography-ui-label', !open && '@xl:truncate')}>
          <span dir="auto" className="block font-medium text-foreground @xl:inline">{change.name}</span>
          <span aria-hidden="true" className="hidden w-2 @xl:inline-block" />
          <span dir="auto" className="block text-muted-foreground @xl:inline">{change.description}</span>
        </span>
      </button>
      {open && (
        <p id={detailsId} className="flex flex-wrap items-center ps-7 pe-2 pb-2 typography-meta text-muted-foreground">
          {change.where.map((step, index) => (
            <React.Fragment key={step}>
              {index > 0 && <Icon name="arrow-right-s" className="size-3.5 shrink-0" />}
              <span dir="auto">{step}</span>
            </React.Fragment>
          ))}
        </p>
      )}
    </li>
  );
};

export const ForkChanges: React.FC<{ changes: ForkChange[] }> = ({ changes }) => {
  const { t } = useI18n();
  const text = useForkText();
  const [filter, setFilter] = React.useState<ChangeFilter>('all');
  const [query, setQuery] = React.useState('');
  const [showAll, setShowAll] = React.useState(false);
  const sorted = newestFirst(changes);
  const matching = matchingChanges(sorted, filter, query);
  const shortened = !showAll && query.trim() === '' && matching.length > VISIBLE_CHANGES;
  const severalMonths = changesByMonth(sorted).length > 1;
  const countOf = (type: ForkChange['type']) => changes.filter((change) => change.type === type).length;
  const chip = (value: ChangeFilter, label: string, count: number) => (
    { value, label: <>{label} <span className="tabular-nums">{count}</span></> }
  );
  return (
    <SettingsSection title={text('changes')} contentClassName="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SettingsCardSearch value={query} onChange={setQuery} placeholder={text('search')} compact className="mb-0 max-w-none min-w-0 flex-1 basis-48" />
        <SettingsChipGroup
          aria-label={text('changes')}
          value={filter}
          onChange={(next) => { setFilter(next); setShowAll(false); }}
          options={[
            chip('all', text('all'), changes.length),
            chip('feat', text('features'), countOf('feat')),
            chip('fix', t('releaseNotes.group.fixes'), countOf('fix')),
          ]}
        />
      </div>
      {matching.length === 0 && <p className="px-2 typography-ui-label text-muted-foreground">{text('noMatch')}</p>}
      {changesByMonth(shortened ? matching.slice(0, VISIBLE_CHANGES) : matching).map(({ month, rows }) => (
        <div key={month}>
          {severalMonths && <h3 className="mb-1 px-2 typography-meta font-medium text-muted-foreground">{formatForkMonth(month)}</h3>}
          <ul className="space-y-1">{rows.map((change) => <ChangeRow key={change.name} change={change} />)}</ul>
        </div>
      ))}
      {shortened && (
        <button type="button" onClick={() => setShowAll(true)} className="oc-control-focus ms-7 rounded-md typography-ui-label text-muted-foreground outline-none transition-colors hover:text-foreground">
          {text('showAll', { count: matching.length })}
        </button>
      )}
    </SettingsSection>
  );
};
