import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const script = path.join(import.meta.dirname, 'build-details.sh');
const DATE = '2026-12-28T10:20:05Z';
const gitEnv = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};

const stand = (t) => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'fork-details-'));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const git = (args, date = '2026-12-01T00:00:00Z') => {
    const result = spawnSync('git', args, { cwd: repo, env: { ...gitEnv, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const commit = (file, text, date) => {
    fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    fs.writeFileSync(path.join(repo, file), text);
    git(['add', '.']);
    git(['commit', '--quiet', '-m', `change ${file}`], date);
    return git(['rev-parse', 'HEAD']);
  };
  const details = (built, upstream) => spawnSync('bash', [script, built, upstream, DATE], { cwd: repo, env: gitEnv, encoding: 'utf8' });
  git(['init', '--quiet', '--initial-branch=main']);
  commit('packages/electron/package.json', '{"version":"2.12.1"}\n');
  git(['branch', 'upstream']);
  return { git, commit, details };
};

test('a build names its commit, its version and when upstream last came in, not newer upstream work', (t) => {
  const { git, commit, details } = stand(t);
  commit('feature', 'mine\n');
  git(['switch', '--quiet', 'upstream']);
  commit('shared', 'first\n');
  git(['switch', '--quiet', 'main']);
  git(['merge', '--quiet', '--no-edit', 'upstream'], '2026-12-20T06:00:00-06:00');
  const built = commit('feature', 'later\n', '2026-12-25T00:00:00Z');
  git(['switch', '--quiet', 'upstream']);
  const upstream = commit('packages/electron/package.json', '{"version":"2.13.0"}\n');

  const { status, stdout, stderr } = details(built, upstream);

  assert.equal(status, 0, stderr);
  assert.deepEqual(stdout.trim().split('\n'), [
    `OPENCHAMBER_FORK_COMMIT=${built}`,
    `OPENCHAMBER_FORK_BUILT_AT=${DATE}`,
    'OPENCHAMBER_FORK_UPSTREAM_VERSION=2.12.1',
    'OPENCHAMBER_FORK_SYNCED_AT=2026-12-20T12:00:00Z',
  ]);
});

test('a version that would add lines stops the build before anything is printed', (t) => {
  const { git, commit, details } = stand(t);
  const built = commit('packages/electron/package.json', '{"version":"2.13.0\\nBASH_ENV=attack"}\n');

  const { status, stdout, stderr } = details(built, git(['rev-parse', 'upstream']));

  assert.notEqual(status, 0);
  assert.equal(stdout, '');
  assert.match(stderr, /version/);
});
