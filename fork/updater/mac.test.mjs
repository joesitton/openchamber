import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { createMac } from './mac.mjs';

const withGh = (t, script, options) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fork-mac-'));
  const { PATH } = process.env;
  fs.writeFileSync(path.join(dir, 'gh'), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  process.env.PATH = `${dir}:${PATH}`;
  t.after(() => {
    process.env.PATH = PATH;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return createMac({ dataDir: dir, ...options });
};

test('a check that hangs is stopped and reported', { timeout: 10_000 }, (t) => {
  const mac = withGh(t, 'exec sleep 30', { timeoutMs: 500 });
  assert.throws(() => mac.verifyAttestation('manifest.json', 'attestation.jsonl'), /gh did not finish/);
});

test('a failed command reports its own words and not its arguments, which can hold a password', (t) => {
  const mac = withGh(t, 'echo "no matching attestation" >&2; exit 1');
  assert.throws(() => mac.verifyAttestation('manifest.json', 'attestation.jsonl'), { message: 'gh failed: no matching attestation' });
});
