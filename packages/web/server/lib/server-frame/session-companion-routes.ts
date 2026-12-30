import os from 'node:os';
import path from 'node:path';

import { createPluginCheck, type OpenCodeConnection } from '../magic-context/plugin.js';
import { registerMagicContextRoutes } from '../magic-context/routes.js';
import { createMagicContextRuntime } from '../magic-context/runtime.js';
import { registerSessionTodosRoutes } from '../session-todos/routes.js';
import { registerSwarmTeamRoutes } from '../swarm-team/routes.js';
import { createSwarmTeamRuntime } from '../swarm-team/runtime.js';

type App = Parameters<typeof registerSessionTodosRoutes>[0] & Parameters<typeof registerSwarmTeamRoutes>[0] & Parameters<typeof registerMagicContextRoutes>[0];

const swarmBoardDirectory = (): string => (
  process.env.SWARM_BOARD_DIR ?? path.join(os.homedir(), '.local', 'share', 'opencode', 'swarm-board')
);

const magicContextFiles = () => ({
  databaseFile: path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'cortexkit', 'magic-context', 'context.db'),
  configFile: path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'cortexkit', 'magic-context.jsonc'),
});

type Dependencies = Parameters<typeof registerSessionTodosRoutes>[1] & OpenCodeConnection;

export const registerSessionCompanionRoutes = (app: App, { sessionTodosRuntime, buildOpenCodeUrl, getOpenCodeAuthHeaders }: Dependencies) => {
  registerSessionTodosRoutes(app, { sessionTodosRuntime });
  registerSwarmTeamRoutes(app, { swarmTeamRuntime: createSwarmTeamRuntime({ directory: swarmBoardDirectory() }) });
  registerMagicContextRoutes(app, {
    magicContextRuntime: createMagicContextRuntime({
      ...magicContextFiles(),
      isPluginActive: createPluginCheck({ buildOpenCodeUrl, getOpenCodeAuthHeaders }),
    }),
  });
};
