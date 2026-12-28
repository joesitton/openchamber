import type { ForkChange } from './forkBuild';

export const VISIBLE_CHANGES = 10;

export type ChangeFilter = 'all' | ForkChange['type'];

export type ChangeMonth = { month: string; rows: ForkChange[] };

export const newestFirst = (changes: readonly ForkChange[]): ForkChange[] => (
  [...changes].reverse().sort((a, b) => b.added.localeCompare(a.added))
);

export const matchingChanges = (changes: readonly ForkChange[], filter: ChangeFilter, query: string): ForkChange[] => {
  const needle = query.trim().toLowerCase();
  return changes.filter((change) => (
    (filter === 'all' || change.type === filter)
    && [change.name, change.description, ...change.where].join(' ').toLowerCase().includes(needle)
  ));
};

export const changesByMonth = (changes: readonly ForkChange[]): ChangeMonth[] => {
  const months: ChangeMonth[] = [];
  for (const change of changes) {
    const month = change.added.slice(0, 7);
    const current = months.at(-1);
    if (current?.month === month) current.rows.push(change);
    else months.push({ month, rows: [change] });
  }
  return months;
};
