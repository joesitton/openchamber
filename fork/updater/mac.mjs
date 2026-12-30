// The macOS side of the updater: signing, checks, notifications.

import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const APP_ID = 'dev.openchamber.desktop';
const REPO = 'joesitton/openchamber';
const FRAMEWORK = 'Contents/Frameworks/Electron Framework.framework/Versions/A/Electron Framework';

/** Errors leave the arguments out: some hold the keychain password. */
const createRun = (timeout) => (command, args, options = {}) => {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout, killSignal: 'SIGKILL', ...options });
  } catch (error) {
    const name = path.basename(command);
    if (error.code === 'ETIMEDOUT') throw new Error(`${name} did not finish in ${timeout / 1000} seconds`);
    throw new Error(`${name} failed: ${error.stderr?.trim() || error.code || `exit code ${error.status}`}`);
  }
};

const CERTIFICATE_CONFIG = `[req]
distinguished_name = dn
x509_extensions = ext
prompt = no
[dn]
CN = OpenChamber Fork Local
[ext]
basicConstraints = critical,CA:false
keyUsage = critical,digitalSignature
extendedKeyUsage = critical,codeSigning
`;

/**
 * A self-signed certificate in a keychain of its own. codesign only finds
 * identities on the keychain search list, so it runs with a HOME whose list
 * holds just this keychain and the user's own list is never changed.
 */
const signingIdentity = (dataDir, run) => {
  const dir = path.join(dataDir, 'signing');
  const home = path.join(dir, 'home');
  const keychain = path.join(dir, 'signing.keychain-db');
  const passwordFile = path.join(dir, 'password');
  const fingerprintFile = path.join(dir, 'fingerprint');
  const env = { ...process.env, HOME: home };

  const create = () => {
    if (fs.existsSync(fingerprintFile)) return false;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(home, 'Library', 'Preferences'), { recursive: true, mode: 0o700 });
    fs.mkdirSync(path.join(home, 'Library', 'Keychains'), { recursive: true, mode: 0o700 });
    fs.chmodSync(dir, 0o700);
    const file = (name) => path.join(dir, name);
    const password = randomBytes(24).toString('hex');
    try {
      fs.writeFileSync(file('cert.cnf'), CERTIFICATE_CONFIG);
      run('/usr/bin/openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '7300', '-config', file('cert.cnf'), '-keyout', file('key.pem'), '-out', file('cert.pem')]);
      run('/usr/bin/openssl', ['pkcs12', '-export', '-inkey', file('key.pem'), '-in', file('cert.pem'), '-out', file('identity.p12'), '-passout', 'env:P12_PASSWORD'], { env: { ...process.env, P12_PASSWORD: password } });
      fs.writeFileSync(passwordFile, password, { mode: 0o600 });
      run('/usr/bin/security', ['create-keychain', '-p', password, keychain], { env });
      run('/usr/bin/security', ['set-keychain-settings', keychain], { env });
      run('/usr/bin/security', ['unlock-keychain', '-p', password, keychain], { env });
      run('/usr/bin/security', ['import', file('identity.p12'), '-k', keychain, '-P', password, '-T', '/usr/bin/codesign'], { env });
      run('/usr/bin/security', ['set-key-partition-list', '-S', 'apple-tool:,apple:,codesign:', '-s', '-k', password, keychain], { env });
      run('/usr/bin/security', ['list-keychains', '-d', 'user', '-s', keychain], { env });
      const fingerprint = run('/usr/bin/openssl', ['x509', '-in', file('cert.pem'), '-noout', '-fingerprint', '-sha1']).replace(/^.*=/, '').replaceAll(':', '').trim();
      // Written last: its presence means the identity is complete.
      fs.writeFileSync(fingerprintFile, fingerprint);
    } finally {
      for (const name of ['cert.cnf', 'key.pem', 'identity.p12']) fs.rmSync(file(name), { force: true });
    }
    return true;
  };

  const sign = (bundle) => {
    if (!fs.existsSync(fingerprintFile)) throw new Error('There is no signing certificate; run the setup command');
    run('/usr/bin/security', ['unlock-keychain', '-p', fs.readFileSync(passwordFile, 'utf8'), keychain], { env });
    run('/usr/bin/codesign', ['--force', '--deep', '--preserve-metadata=entitlements,flags,identifier', '--timestamp=none', '--keychain', keychain, '--sign', fs.readFileSync(fingerprintFile, 'utf8'), bundle], { env });
    run('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle]);
  };

  return { create, sign };
};

export const createMac = ({ dataDir, timeoutMs = 5 * 60_000 }) => {
  const run = createRun(timeoutMs);
  const identity = signingIdentity(dataDir, run);
  return {
    createIdentity: identity.create,
    sign: identity.sign,

    /** The window, its helpers and the background server all keep the framework open. */
    isRunning: (bundle) => {
      if (!fs.existsSync(bundle)) return false;
      const framework = path.join(bundle, FRAMEWORK);
      if (!fs.existsSync(framework)) throw new Error(`Cannot tell whether ${bundle} is running: it has no Electron framework`);
      const { stdout, stderr, status, error } = spawnSync('/usr/sbin/lsof', ['-w', '-nP', '-t', framework], { encoding: 'utf8', timeout: timeoutMs });
      if (error) throw error;
      if (status !== 0 && stderr.trim()) throw new Error(`lsof failed: ${stderr.trim()}`);
      return stdout.trim() !== '';
    },

    /** Built by this fork's workflow on its main branch, on GitHub's own runners. */
    verifyAttestation: (file, bundle) => run('gh', [
      'attestation', 'verify', file,
      '--bundle', bundle,
      '--repo', REPO,
      '--signer-workflow', `${REPO}/.github/workflows/fork-release.yml`,
      '--source-ref', 'refs/heads/main',
      '--deny-self-hosted-runners',
    ]),

    extract: (archive, target) => run('/usr/bin/ditto', ['-x', '-k', archive, target]),

    verifyApp: (bundle) => {
      run('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle]);
      const id = run('/usr/bin/plutil', ['-extract', 'CFBundleIdentifier', 'raw', path.join(bundle, 'Contents', 'Info.plist')]).trim();
      if (id !== APP_ID) throw new Error(`Unexpected app id ${id}`);
    },

    notify: (message) => {
      spawnSync('/usr/bin/osascript', ['-e', 'on run argv', '-e', 'display notification (item 1 of argv) with title "OpenChamber fork"', '-e', 'end run', message], { timeout: timeoutMs });
    },
  };
};
