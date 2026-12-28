import { registerOpenChamberRoutes as registerUpstreamRoutes, type OpenChamberRouteDependencies } from '../self-update/openchamber-routes.js';
import type { Application, Request, Response } from '../shared/http-contracts.js';
import { OFFICIAL_INSTALL_ERROR, OFFICIAL_INSTALLS_BLOCKED } from './identity.js';
import { fetchSyncProblem } from './sync-status.js';

const isAnotherApp = (appType: Request['query'][string]) => (
  appType === 'desktop-electron' || appType === 'mobile-capacitor' || appType === 'vscode'
);

export const registerForkRoutes = (
  app: Application,
  { openchamberVersion }: Pick<OpenChamberRouteDependencies, 'openchamberVersion'>,
  readProblem = fetchSyncProblem,
) => {
  app.get('/api/openchamber/fork-sync', async (_req: Request, res: Response) => {
    res.json({ problem: await readProblem() });
  });
  if (!OFFICIAL_INSTALLS_BLOCKED) return;
  app.get('/api/openchamber/update-check', (req: Request, res: Response, next: () => void) => {
    if (isAnotherApp(req.query.appType)) return next();
    res.json({ available: false, currentVersion: openchamberVersion });
  });
  app.post('/api/openchamber/update-install', (_req: Request, res: Response) => {
    res.status(409).json({ code: 'FORK_BUILD', error: OFFICIAL_INSTALL_ERROR });
  });
};

export const registerOpenChamberRoutes = (app: Application, dependencies: OpenChamberRouteDependencies) => {
  registerForkRoutes(app, dependencies);
  registerUpstreamRoutes(app, dependencies);
};
