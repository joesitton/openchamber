# Fork sync, builds and updates

Tooling that exists only in joesitton/openchamber. It keeps `main` merged with upstream, builds the Mac and Android apps on GitHub and installs the Mac builds on one Mac. Everything lives in this folder and in two workflows, `fork-sync.yml` and `fork-mac.yml`, so upstream merges don't touch it.

## The sync workflow

| Job | What it does | Access |
|---|---|---|
| `prepare` | Merges upstream and picks the commit to build. Stops on a conflict, or when that commit already has a release. | Read-only |
| `test` | Type check, the tests this fork adds or changes, packaging tests | Read-only, no secrets |
| `android` | Builds the Android app, unsigned | Read-only, no secrets |
| `publish` | Signs the APK, updates `main`, attests the APK and publishes the release. `main` only. | Push token, Android key |
| `disable-upstream-workflows` | Turns off every active workflow except these two | Actions write |

- A push builds the branch as it is. Every other run merges upstream first.
- A run on another branch tests and builds, and never publishes.
- The merge isn't pushed until it passes. `merge-upstream.sh` builds the same commit from the same inputs, so each job makes it again and compares the id.
- `main` is updated with a plain push. If `main` moved during the run, GitHub refuses the push and the run fails. The next run starts from the new `main`.
- Merge commits carry `[skip ci]`, because the run that pushes them has already built them.
- The ten newest `fork-*` releases are kept.

### The Mac app

`fork-mac.yml` runs after every sync run on `main`. It takes the newest release, builds the arm64 app for that commit and adds it to the release with its manifest and attestation. It does nothing when the release already has one.

It builds on an Intel Mac, because GitHub is short of Apple silicon ones. An Intel Mac can't run the finished app, so the checks cover its files, processor type and signature, not that it starts.

GitHub cancels a job that gets no Mac within about 15 minutes. That run fails, but `main` and the Android app are already out. The next sync run starts another attempt, even when upstream had nothing new. Until then the release has no Mac app, and the updater keeps to the last one that does.

`main` can therefore hold a commit that doesn't build on a Mac. To try again by hand, run `fork mac app` from the Actions page.

### After a conflict

`main` stays as it was and the run fails. Merge `upstream/main` into `main` by hand, resolve it and push. That push gets its own build.

### The push token

GitHub's built-in token can't push changes to workflow files, and upstream changes those often. `publish` uses `FORK_PUSH_TOKEN`, a fine-grained token for this repository only, with Contents and Workflows write. It is a secret of the `fork-publish` environment, which only `main` can use. When it expires, the "Update main" step fails.

### The Android app

Each release has `OpenChamber-android.apk`. Install it by hand: the updater below is only for the Mac, and the app offers no updates itself.

It has the official app's id but another signature, so Android won't install one over the other. Uninstall the official app first, which also removes its saved servers.

`publish` signs it with `FORK_ANDROID_KEYSTORE_BASE64` and `FORK_ANDROID_KEYSTORE_PASSWORD`, secrets of the same environment. Keep a copy of the key and its password: GitHub can't show them again, and without them the next APK won't install over the last one. A missing key fails the run before `main` changes.

## The updater

Runs in the background every 5 minutes and asks GitHub for a new build at most once an hour. It updates `~/Applications/OpenChamber.app` only.

```bash
node fork/updater/cli.mjs setup      # install, or update the updater itself
node fork/updater/cli.mjs status     # what is installed, waiting and kept
node fork/updater/cli.mjs rollback   # go back to the previous app
node fork/updater/cli.mjs remove     # stop the background job
```

- **Install:** a build goes in only while the app and its background server are both stopped. If the server keeps working after you quit, use Quit and Stop Server.
- **Rollback:** quit the app first. The build you leave is skipped, and the next newer one installs as usual. App data is never touched, so changes a newer version made to it stay.
- **Updating the updater:** `setup` copies the code, so a sync can't change what runs in the background. Run `setup` again to pick up changes.
- **Files:** `~/Library/Application Support/OpenChamber Fork Updater`. **Log:** `~/Library/Logs/OpenChamber/fork-updater.log`.

### What it checks

A build is refused unless:

1. GitHub's attestation says `fork-mac.yml` made it on this repository's `main`, on GitHub's own runners.
2. The archive matches the checksum in the attested manifest.
3. The app is intact, has the right app id, and names the same commit and build time as the manifest.
4. It is newer than the installed build.

A verified build that fails a later check is skipped for good. One that can't be verified is tried again every hour, because being offline looks the same. You get one notification for each.

This stops altered downloads and builds from anywhere else. It doesn't protect against malicious code in upstream or a dependency, or against someone who controls the GitHub account.

### Signing

macOS ties permissions to the signature. An ad-hoc signature changes with every build, so the updater signs each verified build with a certificate it created on this Mac. The certificate and its password are in the updater's folder, readable only by your user. Any program running as you could sign with it, so it proves nothing to anyone else. If you delete it, macOS will ask for permissions again.

## Build details

Both workflows set `OPENCHAMBER_FORK_COMMIT`, `OPENCHAMBER_FORK_BUILT_AT`, `OPENCHAMBER_FORK_UPSTREAM_VERSION` and `OPENCHAMBER_FORK_SYNCED_AT` for the web build, which writes them to `web-dist/fork-build.json` in the app. The updater refuses a build without that file.

## Tests

```bash
node --test fork/*.test.mjs fork/updater/*.test.mjs
```
