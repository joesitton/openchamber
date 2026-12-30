import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { ConnectionError, createUpdater } from './updater.mjs';

const OLD = { commit: 'a'.repeat(40), builtAt: '2026-12-27T10:20:00Z' };
const NEW = { commit: 'b'.repeat(40), builtAt: '2026-12-28T10:20:00Z' };
const tagOf = ({ commit, builtAt }) => `fork-${builtAt.replace(/[-:]/g, '').slice(0, 13).replace('T', '-')}-${commit.slice(0, 12)}`;

const writeApp = (app, build) => {
  const resources = path.join(app, 'Contents', 'Resources', 'web-dist');
  fs.mkdirSync(resources, { recursive: true });
  if (build) fs.writeFileSync(path.join(resources, 'fork-build.json'), JSON.stringify({ schemaVersion: 1, ...build }));
};
const commitOf = (app) => JSON.parse(fs.readFileSync(path.join(app, 'Contents', 'Resources', 'web-dist', 'fork-build.json'), 'utf8')).commit;

/** A real folder tree and real files; only GitHub and the macOS tools are stood in for. */
const stand = (t, { installed = OLD, release = NEW } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fork-updater-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const app = path.join(dir, 'Applications', 'OpenChamber.app');
  writeApp(app, installed);
  const world = { release, running: false, attested: true, archive: Buffer.from('the archive'), appInside: release, downloads: 0, notices: [], signed: [], now: Date.parse('2026-12-28T12:00:00Z') };
  const manifest = () => ({
    schemaVersion: 1,
    tag: tagOf(world.release),
    commit: world.release.commit,
    builtAt: world.release.builtAt,
    upstreamVersion: '2.12.1',
    file: 'OpenChamber-mac-arm64.zip',
    sha256: createHash('sha256').update('the archive').digest('hex'),
  });
  const updater = createUpdater({
    app,
    dataDir: path.join(dir, 'data'),
    now: () => world.now,
    log: () => {},
    github: {
      listReleases: async () => [
        { tag: 'v2.12.1', files: ['OpenChamber-mac-arm64.zip'] },
        { tag: tagOf(world.release), files: ['OpenChamber-android.apk', 'manifest.json', 'attestation.jsonl', 'OpenChamber-mac-arm64.zip'] },
        ...world.withoutMac ?? [],
      ],
      download: async (tag, name, target) => {
        if (world.offline) throw new ConnectionError('offline');
        if (name.endsWith('.zip') && !world.archive) throw new ConnectionError('connection lost');
        world.downloads += 1;
        const files = { 'manifest.json': JSON.stringify(manifest()), 'attestation.jsonl': '{}', 'OpenChamber-mac-arm64.zip': world.archive };
        fs.writeFileSync(target, files[name]);
      },
    },
    mac: {
      isRunning: () => world.running || world.opensDuringSwap?.(),
      verifyAttestation: () => { if (!world.attested) throw new Error('no matching attestation'); },
      extract: (_archive, target) => writeApp(path.join(target, 'OpenChamber.app'), world.appInside),
      verifyApp: () => {},
      sign: (bundle) => world.signed.push(bundle),
      notify: (message) => world.notices.push(message),
    },
  });
  return { app, dir, updater, world };
};

test('a new build waits while the app is open and goes in once it is closed', async (t) => {
  const { app, updater, world } = stand(t);
  world.running = true;
  await updater.run();
  assert.equal(commitOf(app), OLD.commit);
  assert.equal(world.signed.length, 1);
  assert.equal(world.notices.length, 1);

  world.running = false;
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
});

test('the same build is not downloaded or announced again', async (t) => {
  const { updater, world } = stand(t);
  world.running = true;
  await updater.run();
  const { downloads } = world;
  world.now += 24 * 60 * 60 * 1000;
  await updater.run();
  assert.equal(world.downloads, downloads);
  assert.equal(world.notices.length, 1);
});

test('GitHub is asked at most once an hour', async (t) => {
  const { app, updater, world } = stand(t, { release: OLD });
  await updater.run();
  world.release = NEW;
  world.appInside = NEW;
  await updater.run();
  assert.equal(commitOf(app), OLD.commit);
  world.now += 61 * 60 * 1000;
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
});

test('a newer release still waiting for its Mac app does not hide the last one that has it', async (t) => {
  const { app, updater, world } = stand(t);
  world.withoutMac = [{ tag: tagOf({ commit: 'e'.repeat(40), builtAt: '2026-12-29T10:20:00Z' }), files: ['OpenChamber-android.apk'] }];
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
  assert.deepEqual(world.notices.filter((notice) => /Refused|Could not/.test(notice)), []);
});

test('an older build never replaces a newer one', async (t) => {
  const { app, updater, world } = stand(t, { installed: NEW, release: OLD });
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
  assert.equal(world.signed.length, 0);
});

test('an app without build details, such as a local build, is replaced', async (t) => {
  const { app, updater } = stand(t, { installed: null });
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
});

for (const [name, change, reason] of [
  ['no valid attestation', (world) => { world.attested = false; }, /attestation/],
  ['an archive that does not match its checksum', (world) => { world.archive = Buffer.from('something else'); }, /checksum/],
  ['an app of another commit inside', (world) => { world.appInside = { ...NEW, commit: 'c'.repeat(40) }; }, /commit/],
  ['an app without build details inside', (world) => { world.appInside = null; }, /build details/],
]) {
  test(`a build with ${name} is refused and leaves nothing to install`, async (t) => {
    const { app, updater, world } = stand(t);
    change(world);
    await assert.rejects(updater.run(), reason);
    assert.equal(commitOf(app), OLD.commit);
    world.release = OLD;
    await updater.run();
    assert.equal(commitOf(app), OLD.commit);
  });
}

test('an app opened during the swap keeps running from its old copy, back in place', async (t) => {
  const { app, updater, world } = stand(t);
  let checks = 0;
  // Closed when the swap starts, open after the move.
  world.opensDuringSwap = () => { checks += 1; return checks > 1; };
  await updater.run();
  assert.equal(checks, 2);
  assert.equal(commitOf(app), OLD.commit);

  // The check after the move fails: the app must not stay away.
  checks = 0;
  world.opensDuringSwap = () => { checks += 1; if (checks % 2 === 0) throw new Error('lsof failed'); return false; };
  await assert.rejects(updater.run(), /lsof failed/);
  assert.equal(commitOf(app), OLD.commit);

  world.opensDuringSwap = null;
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
});

test('a swap cut off between its two moves is finished by the next run', async (t) => {
  const { app, dir, updater, world } = stand(t);
  world.running = true;
  await updater.run();
  fs.renameSync(app, path.join(dir, 'data', 'previous'));
  world.running = false;
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
  await updater.rollback();
  assert.equal(commitOf(app), OLD.commit);
});

test('rollback brings the previous app back and the bad build stays out until a newer one', async (t) => {
  const { app, updater, world } = stand(t);
  await updater.run();
  await updater.rollback();
  assert.equal(commitOf(app), OLD.commit);

  world.now += 61 * 60 * 1000;
  await updater.run();
  assert.equal(commitOf(app), OLD.commit);

  world.release = { commit: 'd'.repeat(40), builtAt: '2026-12-29T10:20:00Z' };
  world.appInside = world.release;
  world.now += 61 * 60 * 1000;
  await updater.run();
  assert.equal(commitOf(app), world.release.commit);
});

test('a rollback cut off between its two moves can be run again', async (t) => {
  const { app, updater } = stand(t);
  await updater.run();
  fs.rmSync(app, { recursive: true });
  await updater.rollback();
  assert.equal(commitOf(app), OLD.commit);
});

test('a build that cannot be verified is announced once and tried again, a failed connection is not announced', async (t) => {
  const { app, updater, world } = stand(t);
  world.offline = true;
  await assert.rejects(updater.run(), /offline/);
  assert.equal(world.notices.length, 0);

  world.offline = false;
  world.attested = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    world.now += 61 * 60 * 1000;
    await assert.rejects(updater.run(), /attestation/);
  }
  assert.equal(world.notices.length, 1);
  assert.match(world.notices[0], /could not verify/i);

  world.attested = true;
  world.now += 61 * 60 * 1000;
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
});

test('a verified build that is refused is not downloaded again, and a newer one is', async (t) => {
  const { app, updater, world } = stand(t);
  world.appInside = null;
  await assert.rejects(updater.run(), /build details/);
  const { downloads } = world;
  world.now += 61 * 60 * 1000;
  await updater.run();
  assert.equal(world.downloads, downloads);
  assert.equal(world.notices.length, 1);
  assert.match(world.notices[0], /refused/i);

  world.release = { commit: 'd'.repeat(40), builtAt: '2026-12-29T10:20:00Z' };
  world.appInside = world.release;
  world.now += 61 * 60 * 1000;
  await updater.run();
  assert.equal(commitOf(app), world.release.commit);
});

test('a connection lost during the archive download does not rule the build out', async (t) => {
  const { app, updater, world } = stand(t);
  world.archive = null;
  await assert.rejects(updater.run(), /connection lost/);
  world.archive = Buffer.from('the archive');
  world.now += 61 * 60 * 1000;
  await updater.run();
  assert.equal(commitOf(app), NEW.commit);
});

test('an install that keeps failing is announced once and does not stop the search for newer builds', async (t) => {
  const { app, updater, world } = stand(t);
  world.running = true;
  await updater.run();
  world.notices.length = 0;
  world.running = false;
  world.opensDuringSwap = () => { throw new Error('lsof failed'); };
  world.release = { commit: 'd'.repeat(40), builtAt: '2026-12-29T10:20:00Z' };
  world.appInside = world.release;
  await assert.rejects(updater.run(), /lsof failed/);
  await assert.rejects(updater.run(), /lsof failed/);
  assert.deepEqual(world.notices.filter((notice) => /lsof failed/.test(notice)).length, 1);

  const { downloads } = world;
  world.now += 61 * 60 * 1000;
  await assert.rejects(updater.run(), /lsof failed/);
  assert.ok(world.downloads > downloads);

  world.opensDuringSwap = null;
  await updater.run();
  assert.equal(commitOf(app), world.release.commit);
});

test('rollback refuses while the app is open and when there is nothing to go back to', async (t) => {
  const { app, updater, world } = stand(t);
  await assert.rejects(updater.rollback(), /no previous/i);
  await updater.run();
  world.running = true;
  await assert.rejects(updater.rollback(), /quit/i);
  assert.equal(commitOf(app), NEW.commit);
});
