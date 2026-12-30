import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadLocalSqlite } from '../opencode/local-sqlite.js';
import { createPluginCheck } from './plugin.js';
import { registerMagicContextRoutes } from './routes.js';
import { createMagicContextRuntime } from './runtime.js';

const SESSION = 'ses_magic_1';
const SCHEMA = [
  'CREATE TABLE session_meta (session_id TEXT PRIMARY KEY, harness TEXT, last_observed_model_key TEXT, last_usage_context_limit INTEGER)',
  'CREATE TABLE transform_decisions (session_id TEXT, harness TEXT, message_id TEXT, ts_ms INTEGER, decision TEXT, dropped_tokens INTEGER)',
  'CREATE TABLE compartments (id INTEGER PRIMARY KEY, session_id TEXT, harness TEXT, start_message INTEGER, end_message INTEGER, title TEXT, created_at INTEGER)',
  'CREATE VIRTUAL TABLE message_history_fts USING fts5(session_id UNINDEXED, message_ordinal UNINDEXED, message_id UNINDEXED, role, content)',
  'CREATE TABLE message_fts_rowid_map (session_id TEXT, message_ordinal INTEGER, fts_rowid INTEGER, PRIMARY KEY(session_id, message_ordinal))',
];

let dir;
let app;
let db;
let project;
let openCode;
let answerPlugins;

const magicContextPlugin = (state = { status: 'active' }) => (
  { id: 'opencode-magic-context', source: { type: 'package', target: '@cortexkit/opencode-magic-context' }, features: { server: true }, state }
);
const otherPlugin = { id: 'opencode.agent', source: { type: 'builtin' }, features: { server: true }, state: { status: 'active' } };
const loadPlugins = (...data) => { answerPlugins = (req, res) => res.json({ location: { directory: project }, data }); };

beforeEach(async () => {
  const fake = express();
  fake.get('/api/plugin', (req, res) => answerPlugins(req, res));
  openCode = await new Promise((resolve) => { const server = fake.listen(0, '127.0.0.1', () => resolve(server)); });
  loadPlugins(otherPlugin, magicContextPlugin());
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openchamber-magic-context-'));
  project = path.join(dir, 'project');
  fs.mkdirSync(path.join(project, '.cortexkit'), { recursive: true });
  app = express();
  registerMagicContextRoutes(app, {
    magicContextRuntime: createMagicContextRuntime({
      databaseFile: path.join(dir, 'context.db'),
      configFile: path.join(dir, 'magic-context.jsonc'),
      isPluginActive: createPluginCheck({
        buildOpenCodeUrl: (route) => `http://127.0.0.1:${openCode.address().port}${route}`,
        getOpenCodeAuthHeaders: () => ({}),
      }),
    }),
  });
});

afterEach(async () => {
  await new Promise((resolve) => { openCode.close(resolve); openCode.closeAllConnections(); });
  db?.close();
  db = undefined;
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

const install = (model = 'claude-agent/opus', window = 872_000) => {
  db = loadLocalSqlite()(path.join(dir, 'context.db'));
  for (const statement of SCHEMA) db.run(statement);
  db.run('INSERT INTO session_meta VALUES (?, ?, ?, ?)', [SESSION, 'opencode2', model, window]);
};
const configure = (config) => fs.writeFileSync(path.join(dir, 'magic-context.jsonc'), config);
const decide = (messageId, at, dropped, decision = 'execute', harness = 'opencode2') => (
  db.run('INSERT INTO transform_decisions VALUES (?, ?, ?, ?, ?, ?)', [SESSION, harness, messageId, at, decision, dropped])
);
const summarize = (start, end, title, at) => (
  db.run('INSERT INTO compartments (session_id, harness, start_message, end_message, title, created_at) VALUES (?, ?, ?, ?, ?, ?)', [SESSION, 'opencode2', start, end, title, at])
);
const say = (ordinal, role, content) => {
  db.run('INSERT INTO message_history_fts (rowid, session_id, message_ordinal, message_id, role, content) VALUES (?, ?, ?, ?, ?, ?)', [ordinal, SESSION, ordinal, `msg_${ordinal}`, role, content]);
  db.run('INSERT INTO message_fts_rowid_map VALUES (?, ?, ?)', [SESSION, ordinal, ordinal]);
};
const read = async (status = 200) => (
  (await request(app).get(`/api/magic-context/${SESSION}`).query({ directory: project }).expect(status)).body
);
const limit = async () => (await read()).context.limit;

describe('magic context route', () => {
  it('answers null and creates nothing when the plugin was never used', async () => {
    expect(await read()).toEqual({ context: null });
    expect(fs.existsSync(path.join(dir, 'context.db'))).toBe(false);
  });

  it('answers null when the plugin is switched off or does not know the chat', async () => {
    install();
    configure('{ "enabled": false }');
    expect(await read()).toEqual({ context: null });
    configure('{}');
    db.run('DELETE FROM session_meta');
    expect(await read()).toEqual({ context: null });
  });

  it('answers null for a chat from before the plugin was removed or stopped loading', async () => {
    install();
    expect(await limit()).toBe(566_800);
    loadPlugins(otherPlugin);
    expect(await read()).toEqual({ context: null });
    loadPlugins(otherPlugin, magicContextPlugin({ status: 'failed', error: 'broken' }));
    expect(await read()).toEqual({ context: null });
  });

  it('waits for the plugins of a folder OpenCode only just opened', async () => {
    install();
    answerPlugins = (req, res) => {
      loadPlugins(otherPlugin, magicContextPlugin());
      res.json({ location: { directory: project }, data: [] });
    };
    expect(await limit()).toBe(566_800);
  });

  it('reports a plugin list it cannot read as a failure, not as a removed plugin', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    install();
    answerPlugins = (req, res) => res.status(500).json({ error: 'down' });
    expect(await read(500)).toEqual({ error: 'The Magic Context data could not be read' });
  });

  it('gives each trim the summaries written since the one before it', async () => {
    install();
    summarize(1, 9, 'Before anything was trimmed', 50);
    decide('msg_a', 100, 9_000);
    summarize(10, 19, 'First half', 150);
    summarize(20, 29, 'Second half', 160);
    decide('msg_b', 200, 8_000);
    decide('msg_c', 300, 7_000);
    summarize(30, 39, 'Not trimmed yet', 350);
    expect((await read()).context.trims).toEqual([
      { messageId: 'msg_a', summaries: [{ title: 'Before anything was trimmed', start: 1, end: 9 }] },
      { messageId: 'msg_b', summaries: [{ title: 'First half', start: 10, end: 19 }, { title: 'Second half', start: 20, end: 29 }] },
      { messageId: 'msg_c', summaries: [] },
    ]);
  });

  it('leaves out passes that cleared nothing, repeated an earlier trim or ran in another app', async () => {
    install();
    decide('msg_empty', 100, 0);
    decide('msg_repeat', 200, 9_000, 'defer');
    decide('msg_other', 300, 9_000, 'execute', 'pi');
    expect((await read()).context.trims).toEqual([]);
  });

  it.each([
    ['a token limit', '{ "execute_threshold_tokens": { "default": 300000 } }', 300_000],
    ['the limit of the model over the default', '{ "execute_threshold_tokens": { "default": 300000, "claude-agent/opus": 500000 } }', 500_000],
    ['a limit named after the model alone', '{ "execute_threshold_tokens": { "opus": 400000 } }', 400_000],
    ['at most 90% of the window', '{ "execute_threshold_tokens": { "default": 2000000 } }', 784_800],
    ['a share of the window', '{ "execute_threshold_percentage": 50 }', 436_000],
    ['a share for the model', '{ "execute_threshold_percentage": { "default": 50, "claude-agent/opus": 25 } }', 218_000],
    ['65% without a setting, comments allowed', '{ /* nothing */ }', 566_800],
  ])('reads %s', async (_name, config, expected) => {
    install();
    configure(config);
    expect(await limit()).toBe(expected);
  });

  it('finds the limit of a model whose name has more parts than the setting', async () => {
    install('claude-agent/opus-5-6');
    configure('{ "execute_threshold_tokens": { "claude-agent/opus": 250000, "default": 300000 } }');
    expect(await limit()).toBe(250_000);
  });

  it('gives no limit when the window is unknown or the project sets its own', async () => {
    install('claude-agent/opus', 0);
    expect(await limit()).toBeNull();
    db.run('UPDATE session_meta SET last_usage_context_limit = 872000');
    expect(await limit()).toBe(566_800);
    fs.writeFileSync(path.join(project, '.cortexkit', 'magic-context.jsonc'), '{ "execute_threshold_percentage": 80 }');
    expect(await limit()).toBeNull();
  });

  it('reports a database it cannot read as a failure, not as an absent plugin', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fs.writeFileSync(path.join(dir, 'context.db'), 'not a database');
    expect(await read(500)).toEqual({ error: 'The Magic Context data could not be read' });
  });
});

describe('original messages', () => {
  const messages = (query, status = 200) => request(app).get(`/api/magic-context/${SESSION}/messages`).query(query).expect(status);

  it('returns the messages of a range in order, long ones shortened', async () => {
    install();
    say(3, 'user', 'outside');
    say(2, 'assistant', 'x'.repeat(5_000));
    say(1, 'user', 'first');
    const { body } = await messages({ start: 1, end: 2 });
    expect(body.messages.map(({ id, role }) => [id, role])).toEqual([['msg_1', 'user'], ['msg_2', 'assistant']]);
    expect(body.messages[0].text).toBe('first');
    expect(body.messages[1].text).toHaveLength(600);
  });

  it('refuses a range that is not one', async () => {
    install();
    await messages({ start: 5, end: 2 }, 400);
    await messages({ start: 'a', end: 2 }, 400);
    await messages({}, 400);
  });

  it('refuses more than 200 message numbers at once', async () => {
    install();
    await messages({ start: 1, end: 200 });
    await messages({ start: 1, end: 201 }, 400);
  });
});
