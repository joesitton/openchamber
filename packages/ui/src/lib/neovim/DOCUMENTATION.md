# Neovim sessions in the client

## Ownership

`neovimApi.ts` owns the requests to `/api/neovim` and their schemas.
`neovimSessions.ts` owns the session of each folder, its terminal connection and
the unsaved text it reports. `hooks/useNeovimScreen` connects a session to the
terminal viewport, and `components/views/files/view/useFileNeovim` decides when
the Files view shows it. The server contract is in
`packages/web/server/lib/neovim/DOCUMENTATION.md`.

## Invariants

- Each folder has one Neovim per window. Open requests for a folder run in order.
- The connection stays open while the window lives, also with no editor on
  screen. It tells the server that this window still owns that Neovim.
- Attaching a screen subscribes again, because that makes the server send the
  current screen.
- Typed text goes to Neovim only when `shownPath` equals the open tab. Before
  that it would land in another file.
- Unsaved Neovim text is listed in `lib/fileDrafts` as held text. Only Neovim can
  save or drop it, so Auto-save skips it and closing a tab always asks.
- Text typed in one editor stays with it until it is saved. A file with a
  built-in draft opens in the built-in editor whatever the setting says, and one
  with unsaved Neovim text stays in Neovim.
- An open that Neovim could not carry out clears `shownPath` and sets `failure`,
  so no typed text goes to the file that is still on screen. Only the failure of
  the latest open counts (`openId`).
- The desktop quit warning covers Neovim only when this app runs the server.
  A closed or reloaded window gets its Neovim back. With no window left to report
  it, the server's quit risk status does.
- A server without the `/api/neovim` route counts as one without Neovim.
- Neovim is offered on web and desktop computers for folders on the host. Phones,
  tablets, VS Code and folders with their own server keep the built-in editor.
- A file outside the folder that the user opens inside Neovim does not get a tab,
  because Files would open it read-only.
