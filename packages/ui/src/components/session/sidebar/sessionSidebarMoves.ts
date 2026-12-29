import type { SessionSidebarRow } from './sessionSidebarRowModel';

type SessionSidebarMoves = {
  previousIndexByKey: ReadonlyMap<string, number>;
  movedKeys: ReadonlySet<string>;
};

const longestOrderedRun = (values: readonly number[]): Set<number> => {
  const tails: number[] = [];
  const before: number[] = [];
  values.forEach((value, position) => {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (values[tails[middle]] < value) low = middle + 1;
      else high = middle;
    }
    before[position] = low > 0 ? tails[low - 1] : -1;
    tails[low] = position;
  });
  const kept = new Set<number>();
  for (let position = tails.at(-1) ?? -1; position >= 0; position = before[position]) kept.add(position);
  return kept;
};

const sessionIdOf = (row: SessionSidebarRow): string | null => (row.kind === 'session' ? row.node.session.id : null);

export const findSessionSidebarMoves = (
  previous: readonly SessionSidebarRow[],
  next: readonly SessionSidebarRow[],
): SessionSidebarMoves | null => {
  if (previous === next) return null;
  const previousByKey = new Map(previous.map((row, index) => [row.key, index]));
  const nextKeys = new Set(next.map((row) => row.key));
  const leftBySessionId = new Map<string, number>();
  previous.forEach((row, index) => {
    const id = sessionIdOf(row);
    if (id && !nextKeys.has(row.key)) leftBySessionId.set(id, index);
  });
  const keys: string[] = [];
  const indexes: number[] = [];
  let reordered = false;
  for (const row of next) {
    const index = previousByKey.get(row.key) ?? leftBySessionId.get(sessionIdOf(row) ?? '');
    if (index === undefined) continue;
    if (indexes.length > 0 && index < indexes[indexes.length - 1]) reordered = true;
    keys.push(row.key);
    indexes.push(index);
  }
  if (!reordered) return null;
  const kept = longestOrderedRun(indexes);
  return {
    previousIndexByKey: new Map(keys.map((key, position) => [key, indexes[position]])),
    movedKeys: new Set(keys.filter((_, position) => !kept.has(position))),
  };
};
