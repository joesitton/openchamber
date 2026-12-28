import { describe, expect, test } from 'bun:test';
import type { ForkChange } from './forkBuild';
import { changesByMonth, matchingChanges, newestFirst } from './forkChanges';

const change = (name: string, added: string, extra: Partial<ForkChange> = {}): ForkChange => (
  { name, added, description: 'Does a thing', type: 'feat', where: ['Settings', 'General'], ...extra }
);
const names = (rows: readonly ForkChange[]) => rows.map((row) => row.name);

describe('fork changes', () => {
  test('puts the newest first, and the later row first within a day', () => {
    expect(names(newestFirst([change('A', '2026-12-27'), change('B', '2027-01-02'), change('C', '2026-12-27')]))).toEqual(['B', 'C', 'A']);
  });

  test('searches the name, description and place, within the chosen type', () => {
    const rows = [
      change('Neovim editor', '2026-12-27', { where: ['Settings', 'General', 'File editor'] }),
      change('Tab scrolling', '2026-12-27', { type: 'fix', description: 'Tabs scroll again' }),
    ];
    expect(names(matchingChanges(rows, 'all', ' FILE '))).toEqual(['Neovim editor']);
    expect(names(matchingChanges(rows, 'all', 'again'))).toEqual(['Tab scrolling']);
    expect(names(matchingChanges(rows, 'fix', ''))).toEqual(['Tab scrolling']);
    expect(matchingChanges(rows, 'fix', 'neovim')).toEqual([]);
  });

  test('groups sorted changes by month, across years', () => {
    const months = changesByMonth(newestFirst([change('A', '2026-12-27'), change('B', '2027-12-01'), change('C', '2026-12-30')]));
    expect(months.map(({ month, rows }) => [month, names(rows)])).toEqual([['2027-12', ['B']], ['2026-12', ['C', 'A']]]);
  });
});
