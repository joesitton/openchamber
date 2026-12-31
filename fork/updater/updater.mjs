// Decides what to download, install and roll back. GitHub and the macOS tools
// come in from outside (cli.mjs), so this file is only the rules.
//
// Folders under dataDir, on the same volume as the app so a swap is a rename:
//   staged/    a verified, signed build waiting for the app to close
//   previous/  the app the last install replaced
//   work/      a download in progress, thrown away on failure
//
// state.json remembers the "settled" release: staged, installed, refused or
// not wanted, so there is nothing left to download from it.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const CHECK_EVERY_MS = 60 * 60 * 1000;
const ARCHIVE = 'OpenChamber-mac-arm64.zip';
const TAG = /^fork-v\d+\.\d+\.\d+$/;
const COMMIT = /^[0-9a-f]{40}$/;
const UTC = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;

/** GitHub could not be reached or answered with an error: nothing is wrong with the build. */
export class ConnectionError extends Error {}

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  }
};

/** Null for an app that does not say what it is: a local or an official build. */
export const readBuild = (bundle) => {
  const build = readJson(path.join(bundle, 'Contents', 'Resources', 'web-dist', 'fork-build.json'));
  return build && COMMIT.test(build.commit) && UTC.test(build.builtAt) ? build : null;
};

const sha256 = async (file) => {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
};

export const createUpdater = ({ app, dataDir, github, mac, now = Date.now, log = console.log }) => {
  const staged = path.join(dataDir, 'staged');
  const previous = path.join(dataDir, 'previous');
  const work = path.join(dataDir, 'work');
  const stateFile = path.join(dataDir, 'state.json');
  const remove = (target) => fs.rmSync(target, { recursive: true, force: true });

  const readState = () => ({ skipped: [], checkedAt: 0, ...readJson(stateFile) });
  const saveState = (change) => {
    fs.writeFileSync(`${stateFile}.tmp`, JSON.stringify({ ...readState(), ...change }, null, 2));
    fs.renameSync(`${stateFile}.tmp`, stateFile);
  };

  const isNewer = (build, than) => !than || build.builtAt > than.builtAt;

  const file = (name) => path.join(work, name);

  const downloadManifest = async (tag) => {
    remove(work);
    fs.mkdirSync(work, { recursive: true });
    await github.download(tag, 'manifest.json', file('manifest.json'));
    await github.download(tag, 'attestation.jsonl', file('attestation.jsonl'));
    mac.verifyAttestation(file('manifest.json'), file('attestation.jsonl'));
    // Trusted from here on: the attestation covers the manifest, and the
    // manifest names the archive's checksum.
    const manifest = readJson(file('manifest.json'));
    if (manifest.tag !== tag || !COMMIT.test(manifest.commit) || !UTC.test(manifest.builtAt)) {
      throw new Error(`The manifest of ${tag} does not describe that release`);
    }
    return manifest;
  };

  const downloadApp = async (manifest) => {
    const { tag } = manifest;
    await github.download(tag, ARCHIVE, file(ARCHIVE));
    if (await sha256(file(ARCHIVE)) !== manifest.sha256) throw new Error(`The archive of ${tag} does not match its checksum`);
    mac.extract(file(ARCHIVE), file('app'));
    const bundle = path.join(file('app'), 'OpenChamber.app');
    mac.verifyApp(bundle);
    const inside = readBuild(bundle);
    if (!inside) throw new Error(`The app of ${tag} has no build details, so it may still install official updates over itself`);
    if (inside.commit !== manifest.commit || inside.builtAt !== manifest.builtAt) {
      throw new Error(`The app of ${tag} is not the commit its manifest names`);
    }
    mac.sign(bundle);
    remove(staged);
    fs.renameSync(bundle, staged);
  };

  /** True when a new build was put in staged/. */
  const check = async () => {
    const { checkedAt, skipped, settled, unverified } = readState();
    if (now() - checkedAt < CHECK_EVERY_MS) return false;
    // Recorded before the attempt: a release that fails is retried hourly, not every run.
    saveState({ checkedAt: now() });
    const versions = (await github.listTags()).filter((name) => TAG.test(name));
    const tag = versions.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
    if (!tag || tag === settled) return false;
    let manifest = null;
    try {
      manifest = await downloadManifest(tag);
      if (skipped.includes(manifest.commit) || !isNewer(manifest, readBuild(app))) {
        saveState({ settled: tag });
        return false;
      }
      await downloadApp(manifest);
      saveState({ settled: tag });
      log(`Ready to install ${tag}`);
      return true;
    } catch (error) {
      if (error instanceof ConnectionError) throw error;
      if (manifest) {
        // The archive is large and will not change, so this release is over.
        saveState({ settled: tag });
        mac.notify(`Refused ${tag}: ${error.message}`);
      } else if (unverified !== tag) {
        // Tried again every hour: gh also fails here when it has no network.
        saveState({ unverified: tag });
        mac.notify(`Could not verify ${tag}: ${error.message}`);
      }
      throw error;
    } finally {
      remove(work);
    }
  };

  const install = () => {
    const build = readBuild(staged);
    if (!build) return;
    if (!fs.existsSync(app)) {
      // An earlier swap stopped after moving the app aside.
      fs.renameSync(staged, app);
    } else {
      if (!isNewer(build, readBuild(app))) {
        remove(staged);
        return;
      }
      if (mac.isRunning(app)) return;
      remove(previous);
      fs.renameSync(app, previous);
      try {
        // Not when the app was opened between the check and the move.
        if (!mac.isRunning(previous)) fs.renameSync(staged, app);
      } finally {
        if (!fs.existsSync(app)) fs.renameSync(previous, app);
      }
      if (fs.existsSync(staged)) return;
    }
    log(`Installed ${build.commit}`);
    mac.notify(`Installed the build of ${build.builtAt.slice(0, 10)} (${build.commit.slice(0, 10)}).`);
  };

  /** Returns the error instead of throwing it, so a newer build can still be fetched. */
  const tryInstall = () => {
    const { installError } = readState();
    try {
      install();
      if (installError) saveState({ installError: null });
      return null;
    } catch (error) {
      if (installError !== error.message) {
        saveState({ installError: error.message });
        mac.notify(`Could not install the new build: ${error.message}`);
      }
      return error;
    }
  };

  return {
    run: async () => {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
      tryInstall();
      const ready = await check();
      const error = tryInstall();
      if (error) throw error;
      if (ready && fs.existsSync(staged)) mac.notify('A new build is ready. It installs after you quit OpenChamber and its server.');
    },

    rollback: async () => {
      if (!fs.existsSync(previous)) throw new Error('There is no previous app to go back to');
      if (mac.isRunning(app)) throw new Error('Quit OpenChamber and its server first');
      const bad = readBuild(app);
      remove(staged);
      // The newest release may be the waiting build just removed, not the bad one.
      saveState({ settled: null });
      if (bad) saveState({ skipped: [...readState().skipped, bad.commit].slice(-20) });
      remove(work);
      if (fs.existsSync(app)) fs.renameSync(app, work);
      fs.renameSync(previous, app);
      remove(work);
      log(`Back to ${readBuild(app)?.commit ?? 'the previous app'}`);
    },

    status: () => ({ installed: readBuild(app), waiting: readBuild(staged), previous: fs.existsSync(previous) ? readBuild(previous) ?? 'unknown build' : null, ...readState() }),
  };
};
