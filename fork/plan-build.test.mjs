import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const script = path.join(import.meta.dirname, 'plan-build.sh');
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
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'fork-plan-'));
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
  const plan = (mode, fork, upstream) => {
    const result = spawnSync('bash', [script, mode, fork, upstream, DATE], { cwd: repo, env: gitEnv, encoding: 'utf8' });
    return { ...result, values: Object.fromEntries(result.stdout.trim().split('\n').map((line) => line.split(/=(.*)/s).slice(0, 2))) };
  };
  git(['init', '--quiet', '--initial-branch=main']);
  commit('packages/electron/package.json', '{"version":"2.12.1"}\n');
  git(['branch', 'upstream']);
  return { git, commit, plan };
};

test('a sync build reports the merge, its time and the version upstream brought', (t) => {
  const { git, commit, plan } = stand(t);
  const fork = commit('feature', 'mine\n');
  git(['switch', '--quiet', 'upstream']);
  const upstream = commit('packages/electron/package.json', '{"version":"2.13.0"}\n');

  const { status, stderr, values } = plan('sync', fork, upstream);

  assert.equal(status, 0, stderr);
  assert.equal(values.base, fork);
  assert.equal(git(['show', '-s', '--format=%P', values.commit]), `${fork} ${upstream}`);
  assert.equal(values.upstream_version, '2.13.0');
  assert.equal(values.synced_at, DATE);
  assert.equal(values.tag, `fork-20261228-1020-${values.commit.slice(0, 12)}`);
});

test('a push build leaves newer upstream work out and dates the sync by the merge that brought upstream in', (t) => {
  const { git, commit, plan } = stand(t);
  commit('feature', 'mine\n');
  git(['switch', '--quiet', 'upstream']);
  commit('shared', 'first\n');
  git(['switch', '--quiet', 'main']);
  git(['merge', '--quiet', '--no-edit', 'upstream'], '2026-12-20T06:00:00-06:00');
  const fork = commit('feature', 'later\n', '2026-12-25T00:00:00Z');
  git(['switch', '--quiet', 'upstream']);
  const upstream = commit('shared', 'second\n');

  const { status, stderr, values } = plan('current', fork, upstream);

  assert.equal(status, 0, stderr);
  assert.equal(values.commit, fork);
  assert.equal(values.synced_at, '2026-12-20T12:00:00Z');
});

test('a version that would add lines to the plan stops it before anything is printed', (t) => {
  const { git, commit, plan } = stand(t);
  const fork = commit('feature', 'mine\n');
  git(['switch', '--quiet', 'upstream']);
  const upstream = commit('packages/electron/package.json', '{"version":"2.13.0\\nbase=attacker"}\n');

  const { status, stdout, stderr } = plan('sync', fork, upstream);

  assert.notEqual(status, 0);
  assert.equal(stdout, '');
  assert.match(stderr, /version/);
});

test('a conflict stops the plan', (t) => {
  const { git, commit, plan } = stand(t);
  const fork = commit('shared', 'mine\n');
  git(['switch', '--quiet', 'upstream']);
  const upstream = commit('shared', 'theirs\n');

  const { status, stdout } = plan('sync', fork, upstream);

  assert.notEqual(status, 0);
  assert.equal(stdout, '');
});
