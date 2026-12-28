# Neovim file editor

## Ownership

`runtime.ts` starts the user's own Neovim for a folder, tracks its state and
serves `/api/neovim`. `bridge-script.ts` is the Lua that runs inside that
Neovim. `screen-replay.ts` keeps what a late client needs to draw the screen.
The terminal runtime owns the PTY, its WebSocket and process cleanup; the
client side lives in `packages/ui/src/lib/neovim`.

## Invariants

- Neovim owns the buffer and every write. The server never writes a file for it
  and only asks Neovim to save, reload, compare, close or move.
- Only server code can start a program in a terminal (`runProgram`). Clients
  send a folder and a file, never an executable or arguments. File paths must be
  absolute and free of line breaks.
- The bridge socket and script live in a `mkdtemp` folder that only this user
  can read. That folder is what keeps other users off the socket, and it goes
  away with the process. The socket takes one connection.
- The bridge needs `vim.uv`, so Neovim 0.10 is the minimum. An older version
  reports `outdated`; Windows always reports `missing`. The version check may take
  30 seconds, because a busy machine can need more than five to start Neovim.
- The bridge sets `vim.g.openchamber = true` before the user's config loads, so
  the config can leave out what the app already shows, such as a file tree:
  `cond = not vim.g.openchamber` in a lazy.nvim plugin spec.
- A buffer without unsaved text reloads when its file changes on disk. One with
  unsaved text is marked `conflict`, and a save fails until the client asks to
  overwrite.
- The watcher asks `checktime` on its first look at a buffer too. `checktime`
  compares the file with what the buffer loaded, so an edit made between the
  load and the first look is still found.
- `entered` counts only files the user went to inside Neovim. Files OpenChamber
  opened do not count, or the client would follow its own request.
- `revision` only grows, also across Neovim restarts, so a client can drop a
  state that arrives late.
- State names a file by the path the client asked for, even when Neovim resolved
  a symlink on the way (`requested`).
- A Neovim that no window is attached to was left behind. The next window on that
  folder gets it back with its unsaved text, under the new window's session id.
  The old id stops existing, so a window that wakes up later shows Neovim as
  closed instead of typing into it. A window that opened a Neovim has 30 seconds
  to attach before another one may take it (`claimedUntil`).
- A failed start leaves no instance behind, so the next open starts a new one.
- Neovim with unsaved text (`holdsWork`) is exempt from idle cleanup, blocks an
  unattended app update and makes the desktop app ask before it quits the
  server. Quitting still ends it; Neovim's swap file is what remains then.
- Commands fail with `NEOVIM_BUSY` while Neovim waits for an answer, such as the
  swap file prompt at startup. The user answers it in the editor. Each command
  carries a deadline shorter than the server's wait, and the bridge skips it
  after that, so a refused command never runs later. A move has none: the file
  has already moved, and nothing sends it again.
- An open is answered before Neovim ran it, because a startup prompt can hold it
  up for as long as the user likes. A failure arrives in the state as
  `failedOpen`, with the `openId` of the request.
- An error from the user's config does not make an open fail when the file is on
  screen and was read; the error is shown inside Neovim. A buffer whose read was
  cut short is deleted, because it is empty and a save would empty the file.
- A move whose old and new path lead to the same file, such as a renamed link to
  a folder, keeps the buffer. Only the path the client knows it by changes.
  Neovim writes through the short name it remembered, which still holds the old
  link, so the bridge re-enters the current folder to make Neovim compute it
  again. It keeps the window's or tab's own folder and fires no `DirChanged`.
- A move that only changes case on a file system that ignores case also leads to
  the same file, but the buffer needs the new name or the next save brings the
  old one back. The bridge renames that buffer in place and reads the file again
  so a plain `:w` works. Both run without autocommands, because an error from the
  user's config would stop them halfway. `FileType` runs afterwards to bring the
  syntax colors back.
- The mark that a buffer was read (`loaded`) goes away when Neovim unloads it.
  `:bdelete` keeps the buffer number, so an old mark would hide a failed read.
- A move carries the conflict mark to the new buffer. It also marks a conflict
  when the moved file no longer matches the time and size the old buffer loaded.
- Buffer events miss a change to a buffer that is not on screen, so the
  one-second timer compares the modified buffers with the last report.

## Decisions

### Why Neovim's own terminal UI and not `nvim --embed`

An embedded UI needs its own grid renderer, input encoding, mouse, IME and
clipboard code in the browser. The app's terminal already has all of these, as
well as its authentication and relay route. Neovim's terminal UI runs there, and
the bridge carries only file state.

### Why a Lua bridge over a socket and not Neovim's RPC server

The bridge has to answer `FileChangedShell` inside Neovim, because Neovim's own
prompt would block the editor. With Lua needed anyway, JSON lines over one
socket avoid a msgpack client on the server.

### Why the Lua is a string

The desktop app packs server files into an archive that Neovim cannot read. The
server writes the script next to the socket for each start.

### Why a move opens a new buffer

Renaming the buffer makes the next `:w` ask for `!`. The bridge opens the new
path and carries the unsaved text over. The undo history is lost. When a folder
moved, this happens for every buffer below it.

### Why the screen replay is not the terminal history

The history is cut at 512 KiB from the front, which would drop the modes a
full-screen program set at its start. The replay keeps the modes and the drawing
since the last clear. A client that attaches also triggers a redraw.
