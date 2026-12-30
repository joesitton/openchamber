// Runs the test files this fork adds or changes over upstream, each through
// its own package's runner. Upstream tests its own files; these are the ones a
// sync can break without anyone else noticing.
//
// Usage: node fork/run-fork-tests.mjs <upstream commit>

import { execFileSync, spawnSync } from 'node:child_process';

const upstream = process.argv[2];
if (!/^[0-9a-f]{40}$/.test(upstream ?? '')) throw new Error('Expected the full upstream commit');

const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=d', '-z', `${upstream}...HEAD`], { encoding: 'utf8' })
  .split('\0')
  .filter((file) => /\.(?:test|spec)\.(?:[cm]?js|jsx|tsx?)$/.test(file));

const suites = new Map();
for (const file of changed) {
  const [, root] = /^(packages\/[^/]+|[^/]+)\//.exec(file) ?? [];
  if (!root) throw new Error(`No test runner is known for ${file}`);
  suites.set(root, [...suites.get(root) ?? [], file]);
}

let failed = false;
for (const [root, files] of suites) {
  const [command, args] = root.startsWith('packages/')
    ? ['bun', ['run', '--cwd', root, 'test', ...files]]
    : ['node', ['scripts/run-isolated-tests.mjs', root, '--', ...files]];
  console.log(`\n${root}: ${files.length} test file(s)`);
  const { status, error } = spawnSync(command, args, { stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) failed = true;
}
if (failed) process.exit(1);
