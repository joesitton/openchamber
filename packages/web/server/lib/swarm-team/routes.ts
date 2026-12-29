import { sessionIdSchema } from '../session-todos/runtime.js';
import type { Response } from '../shared/http-contracts.js';
import type { createSwarmTeamRuntime, SwarmTeam } from './runtime.js';

type RouteResponse = Response<{ team: SwarmTeam | null } | { error: string }>;

interface SwarmTeamApp {
  get: (path: string, handler: (
    req: { params: { sessionId?: unknown } },
    res: RouteResponse,
  ) => Promise<RouteResponse>) => void;
}

export const registerSwarmTeamRoutes = (app: SwarmTeamApp, { swarmTeamRuntime }: { swarmTeamRuntime: ReturnType<typeof createSwarmTeamRuntime> }) => {
  app.get('/api/swarm-team/:sessionId', async (req, res) => {
    const sessionId = sessionIdSchema.safeParse(req.params.sessionId);
    if (!sessionId.success) return res.status(400).json({ error: 'a session id is required' });
    try {
      return res.json({ team: await swarmTeamRuntime.read(sessionId.data) });
    } catch (error) {
      console.warn('[swarm-team] failed to read:', error);
      return res.status(500).json({ error: 'The swarm data could not be read' });
    }
  });
};
