import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import type { ForkBuild, ForkChange } from '../ui/src/lib/fork/forkBuild';
import { FORK } from './server/lib/fork/identity';

const COLUMNS = ['Change', 'Type', 'Where to find it', 'Added'] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isChangeType = (value: string): value is ForkChange['type'] => value === 'feat' || value === 'fix';
const cellsOf = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());

export const parseForkChanges = (markdown: string): ForkChange[] => {
  const lines = markdown.split(/\r?\n/);
  const headerAt = lines.findIndex((line) => line.trim().startsWith('|'));
  if (headerAt < 0) throw new Error('FORK.md has no table of changes.');
  const header = cellsOf(lines[headerAt]);
  const missing = COLUMNS.filter((column) => !header.includes(column));
  if (missing.length > 0) throw new Error(`FORK.md:${headerAt + 1}: the table has no "${missing.join('", "')}" column.`);
  if (!/^\|(\s*:?-+:?\s*\|)+$/.test(lines[headerAt + 1]?.trim() ?? '')) {
    throw new Error(`FORK.md:${headerAt + 2}: expected the line of dashes under the table header.`);
  }

  const changes: ForkChange[] = [];
  const end = lines.findLastIndex((line) => line.trim() !== '') + 1;
  for (let index = headerAt + 2; index < end; index += 1) {
    const fail = (reason: string) => new Error(`FORK.md:${index + 1}: ${reason}`);
    if (!/^\|.*\|$/.test(lines[index].trim())) throw fail('expected a table row. The table must run to the end of the file without gaps.');
    const cells = cellsOf(lines[index]);
    if (cells.length !== header.length) throw fail(`expected ${header.length} cells, found ${cells.length}.`);
    const [change, type, where, added] = COLUMNS.map((column) => cells[header.indexOf(column)]);
    const text = /^\*\*(.+?)\*\*:\s*(.+)$/.exec(change);
    if (!text) throw fail('"Change" must read "**Name**: description".');
    if (!isChangeType(type)) throw fail(`"Type" must be feat or fix, found "${type}".`);
    const location = where.split('>').map((part) => part.trim());
    if (location.some((part) => part === '')) throw fail('"Where to find it" is empty or has an empty step.');
    if (!DAY.test(added) || Number.isNaN(Date.parse(added))) throw fail(`"Added" must be a date such as 2026-12-28, found "${added}".`);
    changes.push({ name: text[1], description: text[2][0].toUpperCase() + text[2].slice(1), type, where: location, added });
  }
  if (changes.length === 0) throw new Error('FORK.md lists no changes.');
  return changes;
};

type ForkBuildDetails = Pick<ForkBuild, 'commit' | 'builtAt' | 'upstreamVersion' | 'syncedAt'>;

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

export const readForkBuildDetails = (
  env: Record<string, string | undefined>,
  fallback: { commit: string | null; upstreamVersion: string },
): ForkBuildDetails => {
  const read = (name: string, valid: (value: string) => boolean, expected: string) => {
    const value = env[name]?.trim();
    if (!value) return null;
    if (!valid(value)) throw new Error(`${name} must be ${expected}, found "${value}".`);
    return value;
  };
  const isTime = (value: string) => ISO_UTC.test(value) && !Number.isNaN(Date.parse(value));
  return {
    commit: read('OPENCHAMBER_FORK_COMMIT', (value) => /^[0-9a-f]{40}$/.test(value), 'a full commit SHA') ?? fallback.commit,
    builtAt: read('OPENCHAMBER_FORK_BUILT_AT', isTime, 'an ISO 8601 UTC time'),
    upstreamVersion: read('OPENCHAMBER_FORK_UPSTREAM_VERSION', (value) => /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value), 'a version such as 2.12.1') ?? fallback.upstreamVersion,
    syncedAt: read('OPENCHAMBER_FORK_SYNCED_AT', isTime, 'an ISO 8601 UTC time'),
  };
};

const headCommit = (root: string): string | null => {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch {
    return null;
  }
};

export const forkBuildPlugin = (root: string, upstreamVersion: string): Plugin => {
  const details = readForkBuildDetails(process.env, { commit: headCommit(root), upstreamVersion });
  const build: ForkBuild = {
    owner: FORK.owner,
    repository: FORK.repository,
    upstreamRepository: FORK.upstreamRepository,
    ...details,
    changes: parseForkChanges(readFileSync(path.join(root, 'FORK.md'), 'utf8')),
  };
  return {
    name: 'openchamber-fork-build',
    config: () => ({ define: { __OPENCHAMBER_FORK__: JSON.stringify(build) } }),
    generateBundle() {
      const known = Object.fromEntries(Object.entries(details).filter(([, value]) => value !== null));
      this.emitFile({ type: 'asset', fileName: 'fork-build.json', source: `${JSON.stringify({ schemaVersion: 1, ...known }, null, 2)}\n` });
    },
  };
};
