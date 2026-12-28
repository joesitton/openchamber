import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { refuseOfficialUpdate } from './identity.js';
import { registerForkRoutes } from './official-updates.js';
import { readSyncProblem } from './sync-status.js';

const createApp = (problem = null) => {
  const app = express();
  registerForkRoutes(app, { openchamberVersion: '2.12.1' }, async () => problem);
  app.use('/api/openchamber', (_req, res) => { res.json({ available: true, version: '99.0.0' }); });
  return app;
};

describe('official updates in a fork build', () => {
  it('refuses an install before upstream can start it', async () => {
    const response = await request(createApp()).post('/api/openchamber/update-install').send({});
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('FORK_BUILD');
  });

  it.each(['', '?appType=web', '?appType=web&updateStatus=true', '?appType=other'])('offers nothing for this server (%s)', async (query) => {
    const response = await request(createApp()).get(`/api/openchamber/update-check${query}`);
    expect(response.body).toEqual({ available: false, currentVersion: '2.12.1' });
  });

  it('still answers an official phone app about its own updates', async () => {
    const response = await request(createApp()).get('/api/openchamber/update-check?appType=mobile-capacitor');
    expect(response.body.version).toBe('99.0.0');
  });

  it('refuses the update command', async () => {
    await expect(refuseOfficialUpdate()).rejects.toThrow('does not install official OpenChamber releases');
  });
});

describe('sync notice', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  const url = 'https://github.com/joesitton/openchamber/actions/runs/1';
  const runs = (conclusion, updated_at = '2026-12-28T09:00:00Z') => ({ workflow_runs: [{ conclusion, updated_at, html_url: url }] });

  it('passes the problem to the page', async () => {
    const problem = { kind: 'failed', at: '2026-12-28T09:00:00Z', url };
    expect((await request(createApp(problem)).get('/api/openchamber/fork-sync')).body).toEqual({ problem });
  });

  it('stays quiet after a recent successful sync', () => {
    expect(readSyncProblem(runs('success'), now)).toBeNull();
  });

  it.each(['failure', 'timed_out', 'startup_failure'])('reports a run that ended as %s', (conclusion) => {
    expect(readSyncProblem(runs(conclusion), now)).toEqual({ kind: 'failed', at: '2026-12-28T09:00:00Z', url });
  });

  it('reports a schedule that stopped running', () => {
    expect(readSyncProblem(runs('success', '2026-12-24T09:00:00Z'), now)?.kind).toBe('stale');
  });

  it.each([[null], [{}], [{ workflow_runs: [] }], [runs('failure', 'not a date')]])('stays quiet without a usable answer', (payload) => {
    expect(readSyncProblem(payload, now)).toBeNull();
  });
});
