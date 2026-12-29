# Fork build

Everything specific to this fork reads `identity.ts`. Upstream files only carry short hooks, because upstream is merged in daily.

## No official installs

`OFFICIAL_INSTALLS_BLOCKED` is a constant in the source, so a build with missing details still refuses official releases.

- **Desktop:** `packages/electron/fork.mjs` replaces electron-updater's `autoUpdater`. Checks report nothing new. Downloads and installs throw. electron-updater creates its own updater when `autoUpdater` is read, so a fork build never reads it.
- **Server:** `official-updates.ts` answers the update check for this server and refuses `update-install` with 409 `FORK_BUILD`, before upstream's handlers. A desktop, phone or VS Code app asking about itself still reaches upstream's check, since it may be an official app.
- **Command line:** `openchamber update` fails with the same message.
- **Shared UI:** `useUpdateStore` skips its check, so no update dialog, toast or badge appears. Updating another machine that runs official OpenChamber still works.

## Build details

`packages/web/vite-fork-build.ts` embeds these in the UI and writes the known ones to `dist/fork-build.json`, where the local updater reads `commit`. A malformed value stops the build.

| Variable | Value | When missing |
|---|---|---|
| `OPENCHAMBER_FORK_COMMIT` | Full SHA | Git's `HEAD` |
| `OPENCHAMBER_FORK_BUILT_AT` | ISO 8601 UTC | Shown as a local build |
| `OPENCHAMBER_FORK_UPSTREAM_VERSION` | Such as `2.12.1` | `packages/web/package.json` |
| `OPENCHAMBER_FORK_SYNCED_AT` | ISO 8601 UTC, the last upstream merge | Line hidden |

Keep them out of `packages/web/server` and `packages/sdk`. Those are hashed into the server build ID, so a new timestamp would restart the server on every update.

## About page

The list comes from the table in `FORK.md`. An unreadable row, unknown type or bad date stops the build with its line number. The page shows the newest first by `Added`, ten at a time, with month headings once the list covers more than one month.

A build can't know that a later sync failed. Opening About calls `GET /api/openchamber/fork-sync`, which asks GitHub's public API for the newest scheduled run of `syncWorkflow` (`sync-status.ts`). The page shows a notice when that run failed or is over three days old. No answer means no notice.

Fork-only text is in `packages/ui/src/lib/fork/forkText.ts`, outside upstream's catalogs. Its type requires every locale.
