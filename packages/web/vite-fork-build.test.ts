import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseForkChanges, readForkBuildDetails } from './vite-fork-build';

const HEADER = '| Change | Type | Where to find it | Added |\n|---|---|---|---|\n';
const table = (row: string) => `# Title\n\n${HEADER}${row}\n`;
const fallback = { commit: null, upstreamVersion: '2.12.1' };

describe('parseForkChanges', () => {
  it('reads a row and splits its settings path', () => {
    expect(parseForkChanges(table('| **Neovim editor**: open files | feat | Settings > General | 2026-12-28 |'))).toEqual([
      { name: 'Neovim editor', description: 'Open files', type: 'feat', where: ['Settings', 'General'], added: '2026-12-28' },
    ]);
  });

  it("reads this repository's FORK.md", () => {
    expect(parseForkChanges(readFileSync(new URL('../../FORK.md', import.meta.url), 'utf8')).length).toBeGreaterThan(0);
  });

  it.each([
    ['no table', '# Title', /no table/],
    ['a missing column', '| Change | Where to find it | Added |\n|---|---|---|\n', /no "Type" column/],
    ['no rows', HEADER, /lists no changes/],
    ['an unknown type', table('| **A**: b | chore | Settings | 2026-12-28 |'), /FORK\.md:5: "Type" must be feat or fix/],
    ['a missing type', table('| **A**: b | | Settings | 2026-12-28 |'), /FORK\.md:5: "Type" must be feat or fix/],
    ['an unnamed change', table('| A b | feat | Settings | 2026-12-28 |'), /FORK\.md:5: "Change" must read/],
    ['a missing cell', table('| **A**: b | feat | Settings |'), /FORK\.md:5: expected 4 cells, found 3/],
    ['a blank line between rows', table('| **A**: b | feat | Settings | 2026-12-28 |\n\n| **C**: d | fix | Settings | 2026-12-28 |'), /FORK\.md:6: expected a table row/],
    ['a row without its first pipe', table('| **A**: b | feat | Settings | 2026-12-28 |\n**C**: d | fix | Settings | 2026-12-28 |'), /FORK\.md:6: expected a table row/],
    ['a leftover conflict marker', table('| **A**: b | feat | Settings | 2026-12-28 |\n<<<<<<< HEAD\n| **C**: d | fix | Settings | 2026-12-28 |'), /FORK\.md:6: expected a table row/],
    ['a date it cannot read', table('| **A**: b | feat | Settings | Dec 28 |'), /FORK\.md:5: "Added" must be a date/],
    ['an impossible date', table('| **A**: b | feat | Settings | 2026-13-01 |'), /FORK\.md:5: "Added" must be a date/],
    ['an empty path step', table('| **A**: b | feat | Settings > | 2026-12-28 |'), /FORK\.md:5: "Where to find it"/],
  ])('stops the build on %s', (_name, markdown, message) => {
    expect(() => parseForkChanges(markdown)).toThrow(message);
  });
});

describe('readForkBuildDetails', () => {
  it('falls back when nothing is set, as in a local build', () => {
    expect(readForkBuildDetails({}, fallback)).toEqual({ commit: null, builtAt: null, upstreamVersion: '2.12.1', syncedAt: null });
  });

  it('uses the values the workflow passes', () => {
    const commit = 'a'.repeat(40);
    expect(readForkBuildDetails({
      OPENCHAMBER_FORK_COMMIT: commit,
      OPENCHAMBER_FORK_BUILT_AT: '2026-12-28T08:00:00Z',
      OPENCHAMBER_FORK_UPSTREAM_VERSION: '2.13.0',
      OPENCHAMBER_FORK_SYNCED_AT: '2026-12-27T08:00:00Z',
    }, fallback)).toEqual({ commit, builtAt: '2026-12-28T08:00:00Z', upstreamVersion: '2.13.0', syncedAt: '2026-12-27T08:00:00Z' });
  });

  it.each([
    ['OPENCHAMBER_FORK_COMMIT', 'd8cfa53'],
    ['OPENCHAMBER_FORK_BUILT_AT', 'yesterday'],
    ['OPENCHAMBER_FORK_UPSTREAM_VERSION', 'v2.12.1'],
    ['OPENCHAMBER_FORK_SYNCED_AT', '2026-12-28'],
  ])('stops the build on a malformed %s', (name, value) => {
    expect(() => readForkBuildDetails({ [name]: value }, fallback)).toThrow(name);
  });
});
