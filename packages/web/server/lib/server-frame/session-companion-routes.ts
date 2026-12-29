import os from 'node:os';
import path from 'node:path';

import { registerSessionTodosRoutes } from '../session-todos/routes.js';
import { registerSwarmTeamRoutes } from '../swarm-team/routes.js';
import { createSwarmTeamRuntime } from '../swarm-team/runtime.js';

type App = Parameters<typeof registerSessionTodosRoutes>[0] & Parameters<typeof registerSwarmTeamRoutes>[0];

const swarmBoardDirectory = (): string => (
  process.env.SWARM_BOARD_DIR ?? path.join(os.homedir(), '.local', 'share', 'opencode', 'swarm-board')
);

export const registerSessionCompanionRoutes = (app: App, { sessionTodosRuntime }: Parameters<typeof registerSessionTodosRoutes>[1]) => {
  registerSessionTodosRoutes(app, { sessionTodosRuntime });
  registerSwarmTeamRoutes(app, { swarmTeamRuntime: createSwarmTeamRuntime({ directory: swarmBoardDirectory() }) });
};
