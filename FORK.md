# Changes in this fork

Changes on this fork's `main` that [openchamber/openchamber](https://github.com/openchamber/openchamber) doesn't have. A row comes off the list once upstream ships the same thing.

Settings > About shows this table, so the build stops if a row can't be read. `Type` is the commit type, `feat` or `fix`. `Added` sets the order and must be a date such as 2026-12-28.

| Change | Type | Where to find it | Default | Added | Upstream |
|---|---|---|---|---|---|
| **Panel tab shortcuts**: a key for each right panel tab | feat | Settings > Shortcuts | Available | 2026-12-27 | In review, [#9719](https://github.com/openchamber/openchamber/pull/9719) |
| **Width per panel**: each side panel remembers its own width | feat | Settings > General | Off | 2026-12-27 | Idea declined, [#5864](https://github.com/openchamber/openchamber/issues/5864) |
| **Tab strip scrolling**: tabs scroll with the pointer between two of them | fix | Desktop top tab bar | On | 2026-12-27 | In review, [#9723](https://github.com/openchamber/openchamber/pull/9723) |
| **Neovim editor**: open files in your own Neovim | feat | Settings > General > File editor | Off | 2026-12-27 | Requested, no PR, [#9716](https://github.com/openchamber/openchamber/issues/9716) |
| **Files in the session sidebar**: the file tree shares the left sidebar with sessions | feat | Settings > General > File tree | Off | 2026-12-28 | Similar request closed as stale, [#2842](https://github.com/openchamber/openchamber/issues/2842) |
| **Fork About page**: describes this fork and blocks official updates | feat | Settings > About | On | 2026-12-28 | Fork only |
| **Smooth terminal scrolling**: the text follows the trackpad by pixels and the mouse wheel glides | feat | Terminal panel | On | 2026-12-28 | No request or PR yet |
| **Terminal scrollback**: keeps thousands of lines instead of a few hundred | fix | Terminal panel | On | 2026-12-28 | No issue or PR yet |
| **Instant row highlight**: list rows light up the moment the pointer reaches them and stay lit across the gaps between rows | fix | Lists, trees and tabs across the app | On | 2026-12-28 | Fork only |
| **Full-height drawn pages**: app-style mockups show in full instead of as a thin strip | fix | Pages an agent draws in the chat | On | 2026-12-28 | Draft PR, [#9761](https://github.com/openchamber/openchamber/pull/9761) |
| **Side chat for extensions**: an extension can open a session beside the main chat instead of replacing it | feat | Extensions that use it | Available | 2026-12-28 | PR open, request closed as a duplicate, [#9760](https://github.com/openchamber/openchamber/pull/9760) |
| **Chats reopen where you left them**: a working chat you left at the end no longer reopens at an earlier reply | fix | Chat | On | 2026-12-28 | Fork only, no issue filed |
| **Steady scrolling up**: the text stays still while images, drawn pages and other older content load above it | fix | Chat | On | 2026-12-28 | Reported, no PR yet, [#9755](https://github.com/openchamber/openchamber/issues/9755) |
| **Snappier controls**: palettes and composer suggestions open at once, buttons give a little when pressed, menus and Settings close faster, chart bars settle sooner, sent messages appear without a fade, and phone sheets and pages slide away when closed | fix | Buttons, menus, palettes, Settings, chat and phone sheets across the app | On | 2026-12-28 | Fork only |
| **What fills the context**: the Context panel shows files, shell output, tools and rules by size, with a chart of each request, and Work Status has a Context section of its own with the largest parts | feat | Context panel and Work Status card | On | 2026-12-28 | No request or PR yet |
| **Project switcher**: icons for All, Chats and each project pick what the session list shows, Active and Pinned filter it further, All and a selected project each have their own Show more size, and a worktree with one session takes one row | feat | Session sidebar, Settings > General > Project switcher | On | 2026-12-28 | No request or PR yet |
| **Tabs of the selected project**: the top tab bar shows only the tabs of the project picked in the sidebar | feat | Settings > General | Off | 2026-12-28 | No request or PR yet |
| **Fast sidebar scrolling**: session rows stay visible while you scroll quickly | fix | Session sidebar | On | 2026-12-28 | Fork only |
| **Live edits in chat**: each edit opens as the agent makes it and stays open above the answer, with long ones cut to 20 lines. Auto keeps them closed while the chat is narrow | feat | Settings > Chat | Off | 2026-12-28 | Earlier PR closed, idea still wanted, [#6250](https://github.com/openchamber/openchamber/pull/6250) |
| **Tooltips close on scroll**: a tooltip no longer floats over the sidebar when you scroll the tabs or a list under it | fix | Tooltips across the app | On | 2026-12-28 | Fork only, no issue filed |
| **Long tab titles wrap**: a tab's tooltip shows a long session title on up to four lines instead of one line as wide as the window | fix | Top tab bar | On | 2026-12-28 | Fork only, no issue filed |
| **Extension menus without a flash**: right-click menus and popups of extensions appear once they are ready instead of showing "Loading..." first, and say so when they are slow or fail | fix | Extensions that open menus or popups | On | 2026-12-28 | Fork only, no issue filed |
| **Agent buddies**: a small animal for each subagent stands on the composer or left of the chat and shows what it is doing, with a bubble for details and permission requests and a list of finished agents. The main agent has a buddy you can pick, drag and throw, which also replaces the status text above the composer. Background commands are little laptops beside it, in place of the strip in the composer, and swarm members pass paper planes, hold a stop sign when blocked and cheer together at the end. Replaces the Subagents section of Work Status, except on phones and in VS Code | feat | Chat, Settings > Chat > Composer > Buddies | On | 2026-12-28 | Fork only |
| **Step timeline**: Tasks shows the agent's plan in order and marks the current step when it waits for you, and the Work Status button shows the count while the panel is closed. Needs `experimental.todo` in the OpenCode config | feat | Work Status > Tasks | On | 2026-12-28 | Fork only |
| **Flat session list**: every session gets its own row instead of nesting under the one that started it | feat | Customize sidebar > Flat list | Off | 2026-12-29 | No request or PR yet |
| **Sliding session rows**: rows slide to their new place when the order changes, and the newest pin comes first | feat | Session list | On | 2026-12-29 | No request or PR yet |
| **Side chat outline**: the session open in the side panel is outlined in the sidebar | feat | Session sidebar | On | 2026-12-29 | No request or PR yet |
| **Linked item count**: a detailed session or worktree row shows its first linked PR or issue and how many more there are, and hovering a session or worktree lists them all | feat | Session sidebar | On | 2026-12-29 | No request or PR yet |
| **Tabs for started sessions**: a session an agent starts for you opens as a kept tab beside the one that started it | feat | Settings > General | Off | 2026-12-29 | Fork only |
| **Tab list**: the number after the tabs opens a searchable list of them, those that need you first, and brings back closed ones where they were. Also in the command palette | feat | Top tab bar, Settings > Shortcuts | On | 2026-12-29 | Fork only |
| **Waiting tabs out of view**: a yellow count at the edge of the tab bar shows tabs that wait for you outside it, and opens the nearest one | feat | Top tab bar | On | 2026-12-29 | Fork only |
| **Closing a right-click menu leaves the tab alone**: clicking outside the menu no longer picks up the tab or session row and drags it | fix | Top tab bar, right panel tabs and session sidebar | On | 2026-12-29 | Fork only, no issue filed |
