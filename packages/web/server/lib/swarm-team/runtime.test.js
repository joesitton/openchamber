import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerSwarmTeamRoutes } from './routes.js';
import { createSwarmTeamRuntime } from './runtime.js';

const RUN = 'ses_run_1';
const member = (name, fields = {}) => ({ name, agent: 'general', session: `ses_${name}`, writeSet: [], ...fields });
const snapshot = (fields = {}) => ({ version: 1, run: RUN, title: 'Fix login', created: 1, updated: 2, members: [member('api')], posts: [], ...fields });

let dir;
let app;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openchamber-swarm-team-'));
  app = express();
  registerSwarmTeamRoutes(app, { swarmTeamRuntime: createSwarmTeamRuntime({ directory: dir }) });
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

const write = (name, content) => fs.writeFileSync(path.join(dir, name), content);
const read = (sessionId, status = 200) => request(app).get(`/api/swarm-team/${sessionId}`).expect(status);

describe('swarm team route', () => {
  it('finds the team from its coordinator and from any member', async () => {
    write(`${RUN}.json`, JSON.stringify(snapshot({ members: [member('api', { task: 'Write the API' }), member('verifier', { waitsFor: ['api'] })] })));
    const team = {
      run: RUN,
      members: [
        { name: 'api', agent: 'general', session: 'ses_api', task: 'Write the API', retired: false, done: false, blocked: false, waitsFor: [] },
        { name: 'verifier', agent: 'general', session: 'ses_verifier', task: null, retired: false, done: false, blocked: false, waitsFor: ['api'] },
      ],
      posts: [],
    };
    expect((await read(RUN)).body).toEqual({ team });
    expect((await read('ses_verifier')).body).toEqual({ team });
  });

  it('tells who posted to whom, without the text', async () => {
    const posts = [
      { n: 1, from: 'coordinator', to: ['api'], text: 'private brief', time: 5 },
      { n: 2, from: 'api', to: ['verifier', 'coordinator'], text: 'private report', time: null },
    ];
    write(`${RUN}.json`, JSON.stringify(snapshot({ posts })));
    expect((await read(RUN)).body.team.posts).toEqual([
      { n: 1, from: 'coordinator', to: ['api'] },
      { n: 2, from: 'api', to: ['verifier', 'coordinator'] },
    ]);
  });

  it('tells who reported done and who is blocked, also for a plugin that does not say', async () => {
    write(`${RUN}.json`, JSON.stringify(snapshot({ members: [member('api', { done: true, blocked: false }), member('ui', { blocked: true }), member('old')] })));
    const flags = (await read(RUN)).body.team.members.map(({ name, done, blocked }) => [name, done, blocked]);
    expect(flags).toEqual([['api', true, false], ['ui', false, true], ['old', false, false]]);
  });

  it('sends only the latest posts of a long run', async () => {
    const posts = Array.from({ length: 50 }, (_, index) => ({ n: index + 1, from: 'api', to: ['coordinator'], text: 'x' }));
    write(`${RUN}.json`, JSON.stringify(snapshot({ posts })));
    const sent = (await read(RUN)).body.team.posts;
    expect(sent).toHaveLength(20);
    expect(sent.at(-1).n).toBe(50);
  });

  it('answers no team for other sessions and before any swarm has run', async () => {
    write(`${RUN}.json`, JSON.stringify(snapshot()));
    expect((await read('ses_other')).body).toEqual({ team: null });
    fs.rmSync(dir, { recursive: true });
    expect((await read(RUN)).body).toEqual({ team: null });
  });

  it('prefers the newest run a session belongs to', async () => {
    write('ses_old.json', JSON.stringify(snapshot({ run: 'ses_old', updated: 1 })));
    write('ses_new.json', JSON.stringify(snapshot({ run: 'ses_new', updated: 9 })));
    expect((await read('ses_api')).body.team.run).toBe('ses_new');
  });

  it('reports a change to the file on the next read', async () => {
    write(`${RUN}.json`, JSON.stringify(snapshot()));
    await read(RUN);
    write(`${RUN}.json`, JSON.stringify(snapshot({ members: [member('api', { retired: true })] })));
    expect((await read(RUN)).body.team.members[0].retired).toBe(true);
  });

  it.each([
    ['broken JSON', `{"version":1,"run":"${RUN}","members":[{"session":"ses_api"`],
    ['an unknown version', JSON.stringify(snapshot({ version: 2 }))],
  ])('fails instead of answering no team for %s', async (_name, content) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    write(`${RUN}.json`, content);
    await read(RUN, 500);
    await read('ses_api', 500);
    expect((await read('ses_other')).body).toEqual({ team: null });
  });

  it('fails when the folder cannot be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fs.rmSync(dir, { recursive: true });
    fs.writeFileSync(dir, '');
    await read(RUN, 500);
  });

  it('rejects a malformed session id', async () => {
    await read('x', 400);
  });
});
