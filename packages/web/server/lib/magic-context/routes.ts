import { z } from 'zod';
import { sessionIdSchema } from '../session-todos/runtime.js';
import type { Response } from '../shared/http-contracts.js';
import type { createMagicContextRuntime, MagicContext } from './runtime.js';

type MagicContextRuntime = ReturnType<typeof createMagicContextRuntime>;
type RouteResponse = Response<
  { context: MagicContext | null } | { messages: ReturnType<MagicContextRuntime['readMessages']> } | { error: string }
>;

interface MagicContextApp {
  get: (path: string, handler: (
    req: { params: { sessionId?: unknown }; query: unknown },
    res: RouteResponse,
  ) => Promise<RouteResponse>) => void;
}

const contextQuerySchema = z.object({ directory: z.string().trim().min(1) });
const MOST_MESSAGES = 200;
const rangeSchema = z.object({ start: z.coerce.number().int().min(0), end: z.coerce.number().int() })
  .refine(({ start, end }) => end >= start && end - start < MOST_MESSAGES);

const UNREADABLE = { error: 'The Magic Context data could not be read' };

export const registerMagicContextRoutes = (app: MagicContextApp, { magicContextRuntime }: { magicContextRuntime: MagicContextRuntime }) => {
  app.get('/api/magic-context/:sessionId', async (req, res) => {
    const sessionId = sessionIdSchema.safeParse(req.params.sessionId);
    const query = contextQuerySchema.safeParse(req.query);
    if (!sessionId.success || !query.success) return res.status(400).json({ error: 'a session id and a directory are required' });
    try {
      return res.json({ context: await magicContextRuntime.read(sessionId.data, query.data.directory) });
    } catch (error) {
      console.warn('[magic-context] failed to read:', error);
      return res.status(500).json(UNREADABLE);
    }
  });

  app.get('/api/magic-context/:sessionId/messages', async (req, res) => {
    const sessionId = sessionIdSchema.safeParse(req.params.sessionId);
    const range = rangeSchema.safeParse(req.query);
    if (!sessionId.success || !range.success) return res.status(400).json({ error: 'a session id and a message range are required' });
    try {
      return res.json({ messages: magicContextRuntime.readMessages(sessionId.data, range.data.start, range.data.end) });
    } catch (error) {
      console.warn('[magic-context] failed to read:', error);
      return res.status(500).json(UNREADABLE);
    }
  });
};
