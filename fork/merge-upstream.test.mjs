import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const script = path.join(import.meta.dirname, 'merge-upstream.sh');
const DATE = '2026-12-28T10:20:00Z';
const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};

const stand = (t) => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'fork-merge-'));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: repo, env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const commit = (file, text) => {
    fs.writeFileSync(path.join(repo, file), text);
    git('add', file);
    git('commit', '--quiet', '-m', `change ${file}`);
    return git('rev-parse', 'HEAD');
  };
  git('init', '--quiet', '--initial-branch=main');
  commit('shared', 'start\n');
  git('branch', 'upstream');
  const merge = (base, upstream, cwd = repo) => spawnSync('bash', [script, base, upstream, DATE], { cwd, env, encoding: 'utf8' });
  return { repo, git, commit, merge };
};

test('a clean merge keeps both sides, has the fork as first parent and moves no branch', (t) => {
  const { git, commit, merge } = stand(t);
  const fork = commit('feature', 'mine\n');
  git('switch', '--quiet', 'upstream');
  const upstream = commit('shared', 'theirs\n');
  git('switch', '--quiet', 'main');

  const result = merge(fork, upstream);

  assert.equal(result.status, 0, result.stderr);
  const merged = result.stdout.trim();
  assert.equal(git('show', '-s', '--format=%P', merged), `${fork} ${upstream}`);
  assert.equal(git('show', `${merged}:feature`), 'mine');
  assert.equal(git('show', `${merged}:shared`), 'theirs');
  assert.equal(git('rev-parse', 'main'), fork);
  // Its push has to start the release workflow, which updates the release pull request.
  assert.doesNotMatch(git('show', '-s', '--format=%B', merged), /\[skip ci\]/);
});

test('the merge is titled as one changelog entry that counts and links what upstream brought', (t) => {
  const { git, commit, merge } = stand(t);
  const start = git('rev-parse', 'upstream');
  const fork = commit('feature', 'mine\n');
  git('switch', '--quiet', 'upstream');
  const first = commit('shared', 'one\n');
  const second = commit('shared', 'two\n');
  const title = (upstream) => git('show', '-s', '--format=%s', merge(fork, upstream).stdout.trim());
  const link = (upstream) => `https://github.com/openchamber/openchamber/compare/${start.slice(0, 12)}...${upstream.slice(0, 12)}`;

  assert.equal(title(first), `feat: merge 1 upstream commit (${link(first)})`);
  assert.equal(title(second), `feat: merge 2 upstream commits (${link(second)})`);
});

test('the same inputs give the same commit in another clone', (t) => {
  const { repo, git, commit, merge } = stand(t);
  const fork = commit('feature', 'mine\n');
  git('switch', '--quiet', 'upstream');
  const upstream = commit('shared', 'theirs\n');
  const clone = `${repo}-clone`;
  t.after(() => fs.rmSync(clone, { recursive: true, force: true }));
  git('clone', '--quiet', repo, clone);

  const first = merge(fork, upstream);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /^[0-9a-f]{40}\n$/);
  assert.equal(merge(fork, upstream, clone).stdout, first.stdout);
});

test('a conflict fails, names the file and prints no commit', (t) => {
  const { git, commit, merge } = stand(t);
  const fork = commit('shared', 'mine\n');
  git('switch', '--quiet', 'upstream');
  const upstream = commit('shared', 'theirs\n');

  const result = merge(fork, upstream);

  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /conflict[\s\S]*shared/i);
});

test('nothing new upstream gives back the fork commit', (t) => {
  const { git, commit, merge } = stand(t);
  const upstream = git('rev-parse', 'upstream');
  const fork = commit('feature', 'mine\n');

  assert.equal(merge(fork, upstream).stdout.trim(), fork);
});
