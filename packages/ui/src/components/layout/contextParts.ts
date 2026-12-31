import type { ContextCategoryId } from '@/lib/opencode/session-context-report';
import { layoutTiles, type ContextRow, type TileBox } from './contextComposition';
import { groupEntries, hasMessage, sortEntries, type ContextEntry } from './contextEntries';

export type ShellKind = 'read' | 'checks' | 'git' | 'database' | 'other';

export type ContextPart = { id: string; tokens: number } & (
  | { type: 'entry'; label: string; opens: boolean }
  | { type: 'kind'; kind: ShellKind }
  | { type: 'category'; category: ContextCategoryId }
  | { type: 'rest'; count: number }
);

const PREAMBLE = /^\s*(?:cd\s+(?:"[^"]*"|'[^']*'|\S+)\s*(?:&&|;)|[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\S*)\s|(?:sudo|time|env|command)\s|timeout\s+\S+\s)\s*/;
const SHELL_KINDS: ReadonlyArray<readonly [ShellKind, RegExp]> = [
  ['git', /^(?:git|gh)\b/],
  ['database', /^(?:sqlite3|psql|mysql|redis-cli|mongosh|duckdb)\b/],
  ['checks', /^(?:(?:bun|npm|pnpm|yarn)\s.*?\b(?:test|check|lint|typecheck|type-check|build)|(?:(?:bunx|npx)\s+)?(?:vitest|jest|playwright|tsc|eslint|oxlint|biome|pytest|mypy|ruff)\b|(?:go|cargo)\s+(?:test|vet|check|clippy|build)\b|make\b)/],
  ['read', /^(?:rg|grep|ls|cat|sed|awk|head|tail|wc|find|fd|tree|stat|du|df|jq|diff|which|file|bat|less)\b/],
];

export const shellKind = (command: string): ShellKind => {
  let rest = command.trim();
  while (PREAMBLE.test(rest)) rest = rest.replace(PREAMBLE, '');
  return SHELL_KINDS.find(([, pattern]) => pattern.test(rest))?.[0] ?? 'other';
};

export const entryKey = (category: ContextCategoryId, entry: ContextEntry): string => `${category}/${entry.id}`;

export const partOfEntry = (category: ContextCategoryId, entry: ContextEntry): string => (
  category === 'shell' ? `kind/${shellKind(entry.label)}` : entryKey(category, entry)
);

const MAX_ENTRY_PARTS = 11;
const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1) || path;

const splitRow = (row: ContextRow): ContextPart[] => {
  const entries = sortEntries(groupEntries(row.id, row.items), 'largest');
  if (entries.length === 0) return [];
  const parts: ContextPart[] = [];
  let shown = 0;
  if (row.id === 'shell') {
    const kinds = new Map<ShellKind, number>();
    for (const entry of entries) {
      const kind = shellKind(entry.label);
      kinds.set(kind, (kinds.get(kind) ?? 0) + entry.tokens);
      shown += entry.items.length;
    }
    for (const [kind, tokens] of kinds) parts.push({ type: 'kind', kind, id: `kind/${kind}`, tokens });
  } else {
    for (const entry of entries.slice(0, MAX_ENTRY_PARTS)) {
      const label = row.id === 'files' ? fileName(entry.label) : entry.label;
      parts.push({ type: 'entry', id: entryKey(row.id, entry), label, tokens: entry.tokens, opens: hasMessage(entry) });
      shown += entry.items.length;
    }
  }
  const count = row.count - shown;
  const tokens = row.tokens - parts.reduce((sum, part) => sum + part.tokens, 0);
  if (count > 0 && tokens > 0) parts.push({ type: 'rest', id: `rest/${row.id}`, count, tokens });
  return parts;
};

export const splitRows = (rows: readonly ContextRow[]): ContextPart[] => (
  rows.length === 1
    ? splitRow(rows[0])
    : rows.map((row) => ({ type: 'category', category: row.id, id: row.id, tokens: row.tokens }))
);

export const layoutParts = (parts: readonly ContextPart[]): Array<ContextPart & TileBox> => layoutTiles(parts);

export const zoomBox = (box: TileBox, target: TileBox): TileBox => ({
  left: ((box.left - target.left) / target.width) * 100,
  top: ((box.top - target.top) / target.height) * 100,
  width: (box.width / target.width) * 100,
  height: (box.height / target.height) * 100,
});
