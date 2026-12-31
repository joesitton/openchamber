# Fork sync, releases and updates

Tooling that exists only in joesitton/openchamber. It merges upstream into `main`, releases the Mac and Android apps from GitHub and installs the Mac ones on one Mac. Everything lives in this folder and in three workflows, `fork-release.yml`, `fork-sync.yml` and `fork-test.yml`, so upstream merges don't touch it.

## Releasing

Every push to `main` runs the tests. When they pass, [release-please](https://github.com/googleapis/release-please) updates one open pull request with the next version and its changelog. **Merge that pull request to release.** Nothing is built before that.

`fork-release.yml` then runs these jobs:

| Job | What it does | Access |
|---|---|---|
| `test` | Type check, the tests this fork adds or changes, packaging tests | Read-only, no secrets |
| `release-please` | Updates the pull request, or creates the tag and a draft release once it is merged | Push token |
| `test-release` | The same tests on the release's own commit, when that isn't the commit `test` just tested | Read-only, no secrets |
| `android`, `mac` | Build the apps, only for a new release whose commit passed | Read-only, no secrets |
| `publish` | Signs the APK, attests both apps, attaches them and makes the release public | Push token, Android key |
| `disable-upstream-workflows` | Turns off every active workflow except the `fork-*` ones | Actions write |

- **Versions** are the fork's own, tagged `fork-v0.1.0`, because upstream uses `v2.12.1`. A `feat` raises the middle number and a `fix` the last one.
- **Settings and changelog** are in this folder: `release-please-config.json`, `.release-please-manifest.json`, `version.txt` and `CHANGELOG.md`.
- A push to the test branch `ci/fork-sync-build` tests and builds both apps, and releases nothing.

### When a release stays a draft

GitHub often has no free Mac and cancels a job that gets none within about 15 minutes. The release then stays a draft. Open the run and choose **Re-run failed jobs**. Don't choose "Re-run all jobs": release-please would find nothing new, and the apps wouldn't be built. GitHub allows a re-run for 30 days.

A release whose commit fails its tests also stays a draft. Push the fix and release the next version.

The Mac app is built on an Intel Mac, because GitHub is short of Apple silicon ones. An Intel Mac can't run the finished app, so the checks cover its files, processor type and signature, not that it starts.

### Merge titles

Give the merge of a branch a changelog title, such as `feat(home): add the Home page`, not `Merge branch ...`.

release-please reads commits by date and stops at the last release, so it misses a commit written before a release and merged after it. The merge commit is always newer. For the same reason a sync is titled `feat: merge 105 upstream commits (link)`. Commits written after the last release are listed too, next to the line of their merge.

## Syncing with upstream

`fork-sync.yml` merges upstream, runs the same tests on the merge and pushes it to `main`. That push updates the release pull request. A sync doesn't build or release anything.

- The merge isn't pushed until it passes. `merge-upstream.sh` builds the same commit from the same inputs, so each job makes it again and compares the id.
- `main` is updated with a plain push. If `main` moved during the run, GitHub refuses the push and the run fails. The next run starts from the new `main`.
- On another branch it only tests.

### After a conflict

`main` stays as it was and the run fails. Merge `upstream/main` into `main` by hand, resolve it and push, with a title like the one above.

### The push token

GitHub's built-in token can't push changes to workflow files, can't create or publish a release whose workflow files differ from `main`'s, and its pushes start no other workflow. The sync and the releases use `FORK_PUSH_TOKEN` instead, a fine-grained token for this repository only, with read and write access to Contents, Workflows, Issues and Pull requests. It is a secret of the `fork-publish` environment, which only `main` can use. When it expires, the "Update main" step and the `release-please` job fail.

## The Android app

Each release has `OpenChamber-android.apk`. Install it by hand: the updater below is only for the Mac, and the app offers no updates itself.

It has the official app's id but another signature, so Android won't install one over the other. Uninstall the official app first, which also removes its saved servers.

`publish` signs it with `FORK_ANDROID_KEYSTORE_BASE64` and `FORK_ANDROID_KEYSTORE_PASSWORD`, secrets of the same environment. Keep a copy of the key and its password: GitHub can't show them again, and without them the next APK won't install over the last one. Without the key a release stays a draft.

## The updater

Runs in the background every 5 minutes and asks GitHub for a new release at most once an hour. It updates `~/Applications/OpenChamber.app` only.

```bash
node fork/updater/cli.mjs setup      # install, or update the updater itself
node fork/updater/cli.mjs status     # what is installed, waiting and kept
node fork/updater/cli.mjs rollback   # go back to the previous app
node fork/updater/cli.mjs remove     # stop the background job
```

- **Install:** a build goes in only while the app and its background server are both stopped. If the server keeps working after you quit, use Quit and Stop Server.
- **Local builds:** a build you put there yourself stays until the next release.
- **Rollback:** quit the app first. The build you leave is skipped, and the next newer one installs as usual. App data is never touched, so changes a newer version made to it stay.
- **Updating the updater:** `setup` copies the code, so a sync can't change what runs in the background. Run `setup` again to pick up changes.
- **Files:** `~/Library/Application Support/OpenChamber Fork Updater`. **Log:** `~/Library/Logs/OpenChamber/fork-updater.log`.

### What it checks

It takes the highest `fork-v` version. A build is refused unless:

1. GitHub's attestation says `fork-release.yml` made it on this repository's `main`, on GitHub's own runners.
2. The archive matches the checksum in the attested manifest.
3. The app is intact, has the right app id, and names the same commit and build time as the manifest.
4. It was built after the installed one.

A verified build that fails a later check is skipped for good. One that can't be verified is tried again every hour, because being offline looks the same. You get one notification for each.

This stops altered downloads and builds from anywhere else. It doesn't protect against malicious code in upstream or a dependency, or against someone who controls the GitHub account.

### Signing

macOS ties permissions to the signature. An ad-hoc signature changes with every build, so the updater signs each verified build with a certificate it created on this Mac. The certificate and its password are in the updater's folder, readable only by your user. Any program running as you could sign with it, so it proves nothing to anyone else. If you delete it, macOS will ask for permissions again.

## Build details

`build-details.sh` sets `OPENCHAMBER_FORK_COMMIT`, `OPENCHAMBER_FORK_BUILT_AT`, `OPENCHAMBER_FORK_UPSTREAM_VERSION` and `OPENCHAMBER_FORK_SYNCED_AT` for the web build, which writes them to `web-dist/fork-build.json` in the app. The updater refuses a build without that file.

## Tests

```bash
node --test fork/*.test.mjs fork/updater/*.test.mjs
```
