import fs from 'node:fs';
import path from 'node:path';
import { parse as parseJsonc } from 'jsonc-parser';
import { z } from 'zod';
import { loadLocalSqlite } from '../opencode/local-sqlite.js';
import type { LocalSqlite } from '../opencode/local-sqlite.js';

const HARNESS = 'opencode2';
const MAX_SHARE = 90;
const DEFAULT_SHARE = 65;
const MESSAGE_PREVIEW_LENGTH = 600;

const byModelSchema = z.record(z.string(), z.number().positive());
const configSchema = z.object({
  enabled: z.boolean().optional(),
  execute_threshold_tokens: byModelSchema.optional(),
  execute_threshold_percentage: z.union([z.number().positive().transform((share) => ({ default: share })), byModelSchema]).optional(),
});
type Config = z.infer<typeof configSchema>;

const metaRowSchema = z.object({ model: z.string().nullable(), window: z.number().nullable() });
const trimRowSchema = z.object({ messageId: z.string(), at: z.number() });
const summaryRowSchema = z.object({ title: z.string(), start: z.number(), end: z.number(), at: z.number() });
const messageRowSchema = z.object({ id: z.string(), role: z.string(), text: z.string() });

type OriginalMessage = z.infer<typeof messageRowSchema>;
type TrimSummary = { title: string; start: number; end: number };
export type MagicContext = {
  limit: number | null;
  trims: Array<{ messageId: string; summaries: TrimSummary[] }>;
};

const isMissing = (error: unknown): error is NodeJS.ErrnoException => error instanceof Error && 'code' in error && error.code === 'ENOENT';

const readConfig = async (file: string): Promise<Config> => {
  try {
    return configSchema.parse(parseJsonc(await fs.promises.readFile(file, 'utf8'), [], { allowTrailingComma: true }) ?? {});
  } catch (error) {
    if (isMissing(error)) return {};
    throw error;
  }
};

const modelNames = (modelKey: string): string[] => {
  const slash = modelKey.indexOf('/');
  const provider = modelKey.slice(0, Math.max(0, slash));
  const parts = modelKey.slice(slash + 1).split('-');
  return parts.flatMap((_part, index) => {
    const model = parts.slice(0, parts.length - index).join('-');
    return provider ? [`${provider}/${model}`, model] : [model];
  });
};

const settingFor = (settings: z.infer<typeof byModelSchema> | undefined, modelKey: string | null): number | null => {
  if (!settings) return null;
  const name = [...(modelKey ? modelNames(modelKey) : []), 'default'].find((candidate) => Object.hasOwn(settings, candidate));
  return name === undefined ? null : settings[name] ?? null;
};

const trimLimit = (config: Config, modelKey: string | null, window: number): number => {
  const highest = (window * MAX_SHARE) / 100;
  const share = settingFor(config.execute_threshold_percentage, modelKey) ?? DEFAULT_SHARE;
  const wanted = settingFor(config.execute_threshold_tokens, modelKey) ?? (window * share) / 100;
  return Math.floor(Math.min(wanted, highest));
};

const setsLimit = (config: Config): boolean => (
  config.execute_threshold_tokens !== undefined || config.execute_threshold_percentage !== undefined
);

export const createMagicContextRuntime = ({ databaseFile, configFile, isPluginActive }: {
  databaseFile: string;
  configFile: string;
  isPluginActive: (directory: string) => Promise<boolean>;
}) => {
  const query = <T>(work: (db: LocalSqlite) => T): T | null => {
    if (!fs.existsSync(databaseFile)) return null;
    const open = loadLocalSqlite();
    if (!open) throw new Error('SQLite is not available');
    const db = open(databaseFile, { readOnly: true });
    try {
      return work(db);
    } finally {
      db.close();
    }
  };

  const readTrims = (db: LocalSqlite, sessionId: string): MagicContext['trims'] => {
    const trims = z.array(trimRowSchema).parse(db.all(
      `SELECT message_id AS messageId, ts_ms AS at FROM transform_decisions
       WHERE session_id = ? AND harness = ? AND decision = 'execute' AND dropped_tokens > 0 ORDER BY ts_ms`,
      [sessionId, HARNESS],
    ));
    const summaries = z.array(summaryRowSchema).parse(db.all(
      `SELECT title, start_message AS start, end_message AS "end", created_at AS at FROM compartments
       WHERE session_id = ? AND harness = ? ORDER BY start_message`,
      [sessionId, HARNESS],
    ));
    return trims.map(({ messageId, at }, index) => {
      const before = trims[index - 1]?.at ?? Number.NEGATIVE_INFINITY;
      return {
        messageId,
        summaries: summaries.filter((summary) => summary.at > before && summary.at <= at).map(({ title, start, end }) => ({ title, start, end })),
      };
    });
  };

  return {
    read: async (sessionId: string, directory: string): Promise<MagicContext | null> => {
      if (!fs.existsSync(databaseFile)) return null;
      const config = await readConfig(configFile);
      if (config.enabled === false) return null;
      const projectConfig = await readConfig(path.join(directory, '.cortexkit', 'magic-context.jsonc'));
      const context = query((db) => {
        const [meta] = z.array(metaRowSchema).parse(db.all(
          'SELECT last_observed_model_key AS model, last_usage_context_limit AS window FROM session_meta WHERE session_id = ? AND harness = ?',
          [sessionId, HARNESS],
        ));
        if (!meta) return null;
        const limit = meta.window && !setsLimit(projectConfig) ? trimLimit(config, meta.model, meta.window) : null;
        return { limit, trims: readTrims(db, sessionId) };
      });
      return context && await isPluginActive(directory) ? context : null;
    },
    readMessages: (sessionId: string, start: number, end: number): OriginalMessage[] => query((db) => (
      z.array(messageRowSchema).parse(db.all(
        `SELECT f.message_id AS id, f.role AS role, substr(f.content, 1, ${MESSAGE_PREVIEW_LENGTH}) AS text
         FROM message_fts_rowid_map m JOIN message_history_fts f ON f.rowid = m.fts_rowid
         WHERE m.session_id = ? AND m.message_ordinal BETWEEN ? AND ? ORDER BY m.message_ordinal`,
        [sessionId, start, end],
      ))
    )) ?? [],
  };
};
