import { z } from 'zod';
import { runtimeFetch } from '@/lib/runtime-fetch';

const summarySchema = z.object({ title: z.string(), start: z.number(), end: z.number() });
const trimSchema = z.object({ messageId: z.string(), summaries: z.array(summarySchema) });
const contextSchema = z.object({
  context: z.object({ limit: z.number().nullable(), trims: z.array(trimSchema) }).nullable(),
});
const messagesSchema = z.object({
  messages: z.array(z.object({ id: z.string(), role: z.string(), text: z.string() })),
});

export type MagicContextSummary = z.infer<typeof summarySchema>;
export type MagicContextTrim = z.infer<typeof trimSchema>;
export type MagicContext = z.infer<typeof contextSchema>['context'];
export type OriginalMessage = z.infer<typeof messagesSchema>['messages'][number];

const isJson = (response: Response): boolean => /^application\/json\b/i.test(response.headers.get('content-type') ?? '');

export const readMagicContext = async (sessionId: string, directory: string, signal: AbortSignal): Promise<MagicContext> => {
  const response = await runtimeFetch(`/api/magic-context/${encodeURIComponent(sessionId)}`, {
    directory, query: { directory }, headers: { Accept: 'application/json' }, signal,
  });
  if (!isJson(response) && (response.ok || response.status === 404)) return null;
  if (!response.ok) throw new Error(`Magic Context request failed with ${response.status}`);
  return contextSchema.parse(await response.json()).context;
};

export const readOriginalMessages = async (sessionId: string, directory: string, start: number, end: number, signal: AbortSignal): Promise<OriginalMessage[]> => {
  const response = await runtimeFetch(`/api/magic-context/${encodeURIComponent(sessionId)}/messages`, {
    directory, query: { start, end }, headers: { Accept: 'application/json' }, signal,
  });
  if (!response.ok) throw new Error(`Original messages request failed with ${response.status}`);
  return messagesSchema.parse(await response.json()).messages;
};
