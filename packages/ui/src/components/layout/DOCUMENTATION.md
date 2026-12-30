# Layout

## Ownership

This module owns the shared layout's header, session sidebar, workspace zone
frames, file tree, project-action controls and extension hosts. The tab store,
its scopes and seeding belong to `stores/DOCUMENTATION.md`
(`useSessionTabsStore`); surface implementations own their content and editors.

## Project knowledge on a machine

Project knowledge in a machine session uses the same Git identity match as the session's project icon. The hub reads and writes the matched project's notes, todos and plans in its existing store. The machine keeps its own knowledge; opening its session in the hub does not copy or overwrite either store.

## Context panel file tab menu

The menu of a file tab in `ContextPanel.tsx` acts on the right-clicked tab,
including when it is inactive. Copy relative path uses the current project
directory (`contextPanelPaths.ts`, which also labels same-named tabs); reveal
shows where the file tree offers it (`hooks/useFileReveal.ts`: the server offers
it, its files are on this computer and it reports a file manager). The panel
asks the server while it is mounted, not when the menu opens: an item arriving
late would shift Close under the pointer. VS Code does not mount `ContextPanel`,
so it has no such menu.

## Context panel file tabs

`ContextPanel` owns the open-file strip in each workspace zone. Its editor mounts `FilesView`, which has no tab row of its own. The file strip enables `SortableTabsStrip`'s `scrollWithWheel` option, so a regular vertical mouse wheel reaches tabs past either edge without changing the open file or showing a scrollbar. Other context panel tab modes keep their existing wheel behavior.

## Context panel shared pages header

The `pages` surface keeps its tab strip while the header has at least 24rem for it. Narrower, as on a phone, `ContextPagesHeader` shows one title in its place: the surface's name on the list, or a back arrow to the list and the open page's title. The switch is a container query on the header, so a narrow desktop panel gets the same and nothing re-renders on resize. Open pages stay tabs underneath and reachable from the list, which shows every received page.

## Context panel window

`data-theme-part="context-panel"` belongs to the rounded zone card. The
outer slot includes the gutters and stays mounted even when closed. Giving
it the card fill paints stripes beside and below the chat.

`ContextWindowLayout.tsx` is the context panel in a window of its own: the
rail and three zones, with the bottom zone as the center column where a main
window has the chat. `ContextPanel` `variant="center"` fills that column with
no resize handle; `variant="side"` marks the side zones there. No zone in
that window expands, since the center already takes the room. The mode
itself, routing and following the main window live in `lib/contextWindow`
(`DOCUMENTATION.md` there). While a main window is detached, `MainLayout`
mounts no zones, panes, drop overlay or fit arbiter, and keeps only the
closed right zone, which coordinates Work status with the chat width pin. In the rail's place
it shows `DetachedPanelRail`: a pressed button that brings the panel window
to the front, and in the slot of the detach control a button that brings the
panel back to this window, so the panel is never out of reach from the chat
window. The rail and
the zone header (`ContextZoneWindowButtons`) carry the control that detaches
the panel; in the panel window the rail's control sends it back.

- The panel window mounts its own command palette and find in files. The
  palette lists files and the commands that open in the panel
  (`PANEL_WINDOW_COMMAND_IDS`). Sessions, projects, messages, Settings and
  extension commands stay in the main window, which has the chat, pages and
  dialogs they open. A palette command added to that list also registers its
  shortcut in `usePanelPaletteShortcuts`, or its hint names a dead key there.
- The three zone cards in the panel window start at one top edge and share
  one header height: the center card takes no top gutter (the side cards
  have none), and without the desktop header the row is padded by the
  cards' bottom gutter so no card touches the window's edge.
- With macOS vibrancy or Windows Acrylic the detached window tints its whole frame once, including the
  titlebar, rail and empty center. Only the cards paint the opaque canvas;
  painting the center slot would hide the native blur even with no tab open.
- The center is a destination everywhere a zone is chosen: the zone menu
  (`ZoneMoveMenuItems`) names the bottom zone "center" there with its own
  icon, and the drop overlay labels its target the same way.
- Drop targets follow the layout direction: in a right-to-left layout the
  measured physical sides map to the mirrored zones. Their labels are not
  swapped again, because right-to-left dictionaries already name the start
  zone by the side it shows on.
- Drop target frames are opaque, so the zone's content does not read through
  behind the label. An open zone's frame is its card cut to its target
  (`computeZoneDropFrames`): in the panel window a closed side's strip is
  carved out of the center column, and the center card would otherwise run
  under that strip's frame.
- A file surface with no editor beside its tree fills a bottom or center
  zone with the tree; side zones shrink to the tree's width instead.

## Header session tabs

`SessionTabsStrip.tsx` is the header's horizontal working set of sessions, in
the web and desktop header while `sessionTabsEnabled` is on. VS Code and the
setting turned off keep the plain session title (`Header.tsx`). The VS Code
chat header (`VSCodeHeader` in `VSCodeLayout.tsx`) keeps the title as the
session switcher and puts a "⋯" menu beside it with Rename only; the other
session actions stay in the session list. The `rename_current_session`
shortcut opens the same field there; only the chat header on screen takes it,
so the compact layout's chat header, mounted behind the sessions list, and a
new-session draft decline it.

- With `sessionTabsInSidebar` on (off by default) and the project switcher
  shown, the tabs are a vertical list in the session sidebar and the header
  shows the plain title. `useSessionTabsPlace` (`lib/sessionTabsPlace.ts`)
  decides: a closed sidebar, one peeking from the edge or one on files puts
  them back in the header. The header renders the same `SessionTabsStrip` into
  the host element of `SidebarTabsView`, so rows, menu, preview, amber tint and
  shake are shared, and the tab set stays current while the sidebar lists
  sessions. The list has no edge counts and no tab list button: the switcher's
  Active button counts waiting sessions, and the command palette reopens a
  closed tab. Rename opens the title field in the header. A click on the open
  tab or the draft closes a page that covers the chat. New session is a row
  that scrolls with the tabs, and the titlebar's button stays hidden under a
  page too, because the tabs do not leave.
- The open tab in the header takes the chat's fill and runs into the chat card
  below it, with feet that curve out on both sides (`session-tabs-joined` in
  `index.css`). The scroller clips what is outside it, so the strip keeps a
  foot's width (`--oc-tab-foot`, 8px at default corners) at both ends and overlaps
  the card by one pixel. A theme's own chat color reaches the tab as
  `--oc-chat-fill`; a picture or pattern behind the chat cannot be matched, so the
  tab stays flat over one. In the sidebar the
  open tab is a neutral raised step (`session-tab-raised`), not the theme's
  selection colour.
- The bar's fill fades into the top 48px of the chat, at every scroll position
  (`oc-chat-bleed`, behind the chat's content), and the card has no line there.
  The transcript's top band repeats the same gradient, so messages fade into it.
  Below the open tab both carry the chat's fill, placed by anchor, so the tab
  still opens into the chat; it is drawn in the fades, not over the chat, so it
  dims none of the strips and buttons there. A page that covers the chat has neither and
  keeps its edge.
- The tabs and the "+" stay above the chat card (`useTabBarWithinChat`), so the
  open tab never joins a side panel or the gap beside it. The hook watches the
  chat area, which moves with a panel before the chat, and the chat, which moves
  with one after it. The bar over a panel stays empty and drags the window. When
  the strip shrinks, the open tab scrolls back into view unless the user had
  scrolled away from it. Room for one tab always remains, at any interface font
  size, so with a very narrow chat the tab can still pass its edge.
- A click in the session list opens a preview tab that the next click
  replaces. The session menu's "Open in → New tab" opens the session as a kept
  tab, the same as a double-click on the preview tab or a sent message; the
  item hides when the session already has a kept tab in the tab set on
  screen; for a session kept in another project's set it switches to that tab.
- With `sessionTabsForStartedSessions` on (off by default), a session an agent
  creates or forks for the user gets a kept tab after its starter's, without
  opening it (`useStartedSessionTabs`). The `session-created` event names the
  starter in `startedBySessionId`; an agent's own work (`ownWork`) carries no
  starter and gets no tab. Only live events count: a session started while the
  window is closed, disconnected or on another server gets none.
- The store keeps ids and order only. An id whose session is not in the
  loaded list stays stored and does not render, so a partial session list
  never destroys the working set.
- A tab is 11rem wide. When the bar runs out of room, the tabs other than the
  open one shrink evenly to 6rem, which keeps the start of the title readable;
  past that the bar scrolls, with an edge fade while tabs hide behind it. The
  open tab keeps its width. The grid's columns do this: a slot's `min-w` is its
  column's minimum, and `contain-inline-size` keeps a long title from raising
  it. This is a choice of this fork. Upstream rejected shrinking tabs, after an
  earlier version squeezed them to slivers. Tabs do not collapse to icons,
  because tabs of one project share its icon.
- A long title fades out at its end (`.session-tab-title` in `index.css`)
  rather than ending in an ellipsis, which read as clutter next to the state
  mark. Only the wrapper clips the title. Its mask has vertical room for the
  letter tails, offset by a negative margin so the title stays centered.
  The tab's preview, or its tooltip with previews off, wraps the title to at most
  four lines, because a title can be a whole first message.
- Resting on a tab for half a second previews its session (`SessionTabPeek.tsx`,
  `sessionTabPeekEnabled`, on by default), drawn like a card on Home with the
  same parts (`styles/home-card-parts.css`): the project's icon, the title with the project's
  name under it and the shortcut at the top right, then the last question on
  one line, the last reply and a pending permission or question to answer there,
  then a footer with the state and the time after it. A session that needs the user
  has a warning-coloured edge, and its request stands on a warning-tinted band. One card serves all tabs, so a
  neighbour's opens at once. It reads messages through the shared message loader
  and does not select the session. The request shows only after the messages
  loaded or failed, and the messages hold still while it shows, because a change
  would move its buttons under the pointer. The card needs a real pointer move on
  the tab, so one that slides under a still pointer opens nothing, and
  neither does a close button, which has its own tooltip. An open card wins: it
  stays while the pointer is anywhere in the strip, gaps included, and a close
  button previews its own tab without a tooltip. While it is open the strip is no
  window-drag region, since macOS hides the pointer over one. Leaving the strip
  repeats the tab's `mouseleave`, which was held until then, so that Base UI
  closes the card itself: after a `handle.close()` it ignores a pointer that
  comes right back. The strip scrolling the newly opened tab into view does not
  close the card while its own tab stays in view (`noteReveal`). A press, a key on the tab or a scroll closes the card; leaving it does
  not while its text field has focus. Project, branch and PR cards were removed
  upstream as noise, so keep the preview to what is inside the session.
- The tabs sit in one content element inside the scroller that clips to their
  width. A dragged tab's translate would otherwise widen the scroll range, and
  the strip's edge auto-scroll would keep moving the bar into empty space.
- The running or unread mark sits at the tab's end and takes room only while
  shown. The project icon sits at the start; on hover or keyboard focus the
  close button takes its slot, so the tab reserves no room for a control.
- While the session or one of its subagents waits for an answer or a
  permission, the tab is tinted amber and carries the yellow request icon, on
  the active tab too. In the header the active tab's amber runs on through its
  feet and fades out 28px inside the chat (`session-tab-bleed`). Browsers
  without CSS anchor positioning show the tab without that part. A request that arrives shakes its tab once
  (`useNewRequestShake.ts`), but not the active tab, not for requests already
  there on load, and not with reduced motion. After that only the icon moves.
  Reduced motion or turning off animated indicators keeps the icon static, as
  in the sidebar.
- A lead session's tab carries the lead's face, the sidebar's lead mark in
  the lead's color (`LeadAvatarIcon`, see the sidebar's *Leads*), between the
  project icon and the title, so the working set shows which of its sessions
  are leads and which lead each is. The tab's state mark at its end keeps its
  own color.
- The session menu opens on right-click only, without changing the active
  tab. It is the sidebar row's session menu (`SessionActionsMenuItems` in
  `components/session/sidebar/sessions/`, through
  `HeaderSessionActionsMenuItems.tsx`), with Close tab (the way to close one by
  touch) and Close other tabs first (`SessionTabCloseItems.tsx`), and acts on the clicked tab's session whether it is active or not. The title's "⋯"
  menu, with tabs off, is the same menu for the current session. A per-tab
  "⋯" button and controls visible at rest were removed and stay out. A new tab affordance follows the sidebar row patterns
  (`components/session/sidebar/DOCUMENTATION.md`): revealed on hover, menu on
  right-click.
- A "+" right after the last tab, outside the scroller so it stays in view,
  opens a new draft in the folder the tabs belong to. While tabs are shown the
  titlebar's New session button is hidden (`TitlebarLeftControls.tsx`), since
  it would be a second button starting the session in the project root; a
  full-page surface hides the tabs and brings it back.
- Before the first tab, a tabs icon with their number opens the tab list (`SessionTabList.tsx`),
  with room for two digits so the tabs do not shift as the count grows:
  the shown tabs in one list ordered by state, those that need the user first, then the
  recently closed ones. The open session's row is filled. Each row starts with its
  project's icon, which gives way to a close button under the pointer, as on a tab;
  closing leaves the list open, highlights the next open tab and keeps typing in
  the search field. The highlight moves before the row goes (`flushSync`), because
  cmdk highlights the first row when the highlighted one unmounts. It ends with the state mark its tab shows (`SessionTabMark.tsx`)
  right beside its time, as in a sidebar row: a live timer while it works (only the mark when the work
  has none), else how long ago it last did. The search field matches titles and project names, and
  Enter opens the first match. A closed tab reopens kept, at its old place. The
  command palette and the `reopen_session_tab` shortcut, which has no key by
  default, reopen the last one.
- A tab with a pending request whose middle is scrolled out of view counts in a
  yellow button on its side of the strip (`SessionTabEdgeAlert.tsx`), which
  opens the nearest one. The open session never counts. The button lies over the
  strip's edge, where the tabs fade out beneath it. It must take no room of its
  own, and it appears inside a holder that is always there: a strip that changes
  width, scroll or children under a drag loses the dragged tab. While it shows,
  waiting tabs beneath it count too. Tab, list and button read the request through
  `sessionTabRequests.ts`, so they always agree.
- An open new-session draft is a tab at the end, titled with the first line of
  its saved text, else "New session". Leaving the draft removes the tab; the
  draft stays in the sidebar.
- In the desktop app Cmd/Ctrl+W closes the open session tab and activates its
  neighbour, and with nothing to close it closes the window. Web keeps the
  configurable `close_session_tab` shortcut (Alt+W by default), since the
  browser owns Cmd/Ctrl+W.

## SidebarFilesTree modules

`SidebarFilesTree.tsx` only composes; its parts live in `sidebarFilesTree/`:
`useFileTreeListing` (per-root listing cache, loading, re-listing on file changes),
`useVirtualFileTree` (rows, virtualizer, list width, reveal of the selected file),
`useFileTreeToggle` (expand/collapse motion), `useFileTreeDragDrop` (uploads dropped
in, row moves and their confirmation), `useFileTreeDialogs` (create, rename, delete),
`useFileTreeOpening` (opening files and find-in-files matches), `useFileNameSearch`,
`useFileTreeGitMarks`, and the row, search field, toolbar, fallback list, error row,
drop indicator and dialog components. The tree cache is module-scoped in `treeCache.ts`
so it survives the sidebar closing and reopening. A folder change remounts the tree
(the content component is keyed by runtime and directory), so no state is reset on a root change.

## Invariants

- Zone placement belongs to a whole surface. A rail icon, panel tab, header or
  nested terminal strip moves that surface once on drop. Targets are measured
  at drag start; only hover state changes before release. A gesture outside its
  source consumes the source action even when it misses a target. Escape,
  window blur, losing the primary button outside the window, document hiding or
  host unmount cancels the active drag and clears the drop overlay.
- A zone renders only its own tabs. During closing it keeps the last visible
  tab, because store reconciliation can already select another surface.
- Zone frames register body and toolbar hosts and start layout animations
  before keep-alive panes attach. Settle hooks run after the effect that starts
  the animation, so detachment and interactivity settle in the same commit.
- A toolbar receives a header slot only while its pane is visible. Other hosts
  render it inline, and an empty or loading toolbar leaves the zone label visible.
- Docked sizes stay fixed across folders, and across surfaces unless the user
  has each panel remember its own (`lib/surfaces/DOCUMENTATION.md`). Expanded zones preserve
  the chat's size as the window changes. Both leave a usable chat column or row;
  side tree-only zones shrink to the tree while the bottom zone keeps its width.
- Fit calculations use the workspace row, the other zone's stored size and the
  sidebar's pending width. Measuring a departing zone mid-animation otherwise
  clamps a surface moved to the other side and makes it grow a second time.
- The fit arbiter restores displaced zones only in their original project and
  restores a folded sidebar only while the user has not toggled it. Expanded
  folds survive restart; transfers between zones retain the fold until its
  current owner releases it. Bookkeeping updates precede reentrant store writes.
- Cross-window synchronization adopts placement without changing what each
  window has open. A save lacking placement carries no placement update, so
  older clients cannot reset another window's moves. A window follows the
  newest stored save, not the event's copy, and adopts it without saving it
  back, so two windows that saved conflicting moves settle on the later one
  instead of trading them forever.
- The right zone and Work status each animate their own width on the sidebar's
  clock. The chat pin counts both, so one can replace the other without a
  second reflow. The right and bottom zones animate from their outer gutter
  sizes, so opening never nudges the chat the wrong way on the first frame. Avoid
  `:has()` on the chat area to detect a panel toggle: Chromium invalidates
  styles across the transcript before the first frame.
- Full-page surfaces hide the chat, its floating controls, the work-status card
  and the bottom zone. Selecting a session or draft closes the page, including
  switching between drafts whose open boolean stays true. A session tab digit
  also closes it when its session is already the open one. Desktop Close acts
  on that page before session tabs or the window.
- File and terminal Close handlers belong to their own editors or strips. File
  closure must retain the unsaved-edits prompt and reconcile the panel's tabs.
- A file surface always shows its tree or editor. A hidden tree forces the
  editor back, so hiding one column cannot leave a blank panel. With the tree
  in the session sidebar the surface closes with its last file instead.
- With the tree in the session sidebar, `SidebarViewSwitch` takes the place of
  the list controls in the title bar and those move beside the search field.
  Both views stay mounted, the tree from its first showing. The hidden one
  keeps its box (`content-visibility: hidden`), so virtual rows keep their
  sizes and scroll its place, and it is told it is not visible, so it reads
  nothing in the background. The Sessions icon carries the hidden list's most
  urgent mark: waiting on the user, else finished unread. The footer stays
  under both views. The list listens for the search shortcut only while it
  shows, so the shortcut switches views synchronously before it sends the event.
- Chat-tab titles read all live directories, select the most recently updated
  duplicate session and retain stored fallbacks for unloaded directories.
  Closed zones and zones showing other surfaces subscribe to no session titles.
- Browser tabs use the current page identity before the stored opening label.
  Their identity includes directory and tab id, so equal ids across projects
  cannot reuse a view or a space's session in another project.
- Restored browser tabs sleep until shown or explicitly opened or woken by an
  agent. Agent tabs expire after idle time; user tabs share one cross-project
  recent-use limit. Only Chromium hosts offer agent wake actions they can run.
- Agent browser opens and screenshots stay in the background under the calling
  session's project. Browser control reads the remembered user tab from the
  store even when the zone is closed, subject to that project's ownership.
- Loaded browser views retain stable directory/id order across project switches
  because moving a webview reloads its page. Background agent views retain
  layout for snapshots; changing a space session or browser profile remounts
  the view because its session and profile are fixed at creation.
- Drafts awaiting a space keep tab ownership under the project while files,
  browser sessions, branches and action execution use only the running space.
  Until it runs, host files and commands remain unavailable. Cross-project
  chats carry their own directory; tabs lacking one use the panel's directory.
- Knowledge tabs resolve their owner through the shared ownership hook. Unknown
  directories own nothing; a display-label lookup cannot borrow the active project.
- Rail visibility stores hidden surfaces, so newly added surfaces appear by
  default. Hidden entries leave digit shortcuts too. Settings retain temporarily
  unavailable extensions and runtime-filtered entries; groups remain contiguous.
- Rail modifier badges reset on release, blur or digit consumption. A digit
  stays consumed until the next hold, and the configuration control takes no
  digit or sortable position. Disconnected integrations close their surfaces.
- The Git rail badge uses the same root and the same repository list as
  GitView and counts the changed files of every listed repository together
  (`countChangedFiles`). It reads their statuses only while the badge
  can show and no surface showing the repositories reads them already; while
  Git is hidden from the rail it refreshes only a remembered nested
  repository, because the chat keeps only its root warm. Git activity does not
  leak to other surfaces.
- During a width animation of the sidebar or a context zone, the chat takes
  its end width one frame after the click (`usePinWidthThroughLayoutAnimation`
  on the chat's wrapper in `MainLayout`): the transcript re-wraps once, at the
  start, both when a panel opens and when it closes, and the panel or sidebar
  finishes its own animation around the settled text. The click's own frame keeps
  the old width, because re-wrapping a long chat costs 30 ms or more there and
  held back the first paint. While a closing panel or sidebar
  slides away, the wider chat runs under the edge that is still moving and is
  clipped there. The end width is the chat area's live width minus the growth
  of every animating sibling (its declared width against its rendered width),
  the gap before the chat frame included: `--oc-chat-gap` is the width the
  gap is moving to, and the gap itself moves with the sidebar. Set at once
  it pushed the text 8 px against the sidebar's motion. The gap is an element
  of its own (`oc-chat-gap`) beside the frame. As the frame's margin it changed
  the frame's own style, and with an accessibility client attached Chromium then
  serialized the whole chat again at the start and at the end of every toggle:
  two tasks of 70 ms or more for a chat of 2,700 elements (2026-12-26). The
  width is
  recomputed whenever a sibling's declared width changes during the animation:
  a second toggle, an expanded size or the work-status reservation can arrive
  in a later commit. The pinned wrapper sits against the chat edge that does
  not move (the end edge when only something before the chat animates, such
  as the sidebar), so the text is already where it will stay; anchored at the
  moving edge, a centered column slid past its place and jumped back when the
  pin released. When the text column is at its maximum width at the start and
  the chat stays at least that wide, the text cannot re-wrap, so nothing is
  pinned and the centered column glides with the chat. The Full chat width has
  no maximum for the transcript, so every animation pins it; the composer keeps
  the Wider cap inside the same pinned wrapper and lands on its final center in
  the same frame the transcript re-wraps. Skipping the pin for Full left the
  transcript re-wrapping on every animation frame. A width drag clears the
  pin until the layout settles.
- Rail items are memoized and each `SortableContext` gets an id array that
  keeps its identity until the surfaces change. dnd-kit hands a new context to
  every sortable item when its `items` array is new, which re-rendered every
  rail item, with its tooltip and context menu, on each panel toggle.
- Guest badges clear when the visible panel opens, while microphone activity
  remains visible on that panel. Counts stay in accessible labels and tooltips;
  state indicators remain steady and selection remains neutral.
- Context fill uses the final round-trip's reported window, because accumulated
  multi-step token fields count cached prompts repeatedly. Cache hit rate includes
  non-cached input, cache reads and cache writes in its denominator.
- What fills the context comes from OpenCode's experimental
  `session.contextUsage` route (`lib/opencode/session-context-report.ts`), which
  counts the active epoch by category. The panel used to estimate four
  categories from loaded text and put file and shell output under "System &
  tools", because finished tool results are omitted from loaded pages.
  `contextComposition.ts` scales the route's estimates down to the measured
  prompt and names what they cannot explain "Unattributed". The route counts
  only the prompt while the readouts also count the reply, so the reply is a row
  of its own and the rows add up to the readout. After a finished compaction
  nothing is measured until the next reply: the total stays a dash and every
  size carries a "~", as it does when the estimate overshoots the prompt by more
  than 15%, since tokenizers differ by only a few percent. A category this build
  does not know counts as Unattributed.
- The map lays its tiles out for fixed proportions, so resizing the panel never
  reshuffles them. Categories differ by hue alone (`contextCategories.ts`) and
  none is red, which would read as an error. Opening a category, from its block
  or its row, scales the whole map until that block fills it, so the others move
  out past the edges and nothing overlaps. The open block then shows its parts
  (`contextParts.ts`): items, kinds of command for Shell, and one block for what
  OpenCode left out. Shell kinds are read from the start of each command, past
  `cd` and variables. OpenCode cuts that text to 48 characters, so a command
  behind a long folder or variable counts as Other. Hovering lights the matching
  row or block. A block whose item has no message is no button, like its row.
  Focus moves to the map after a click, so Escape goes back and no ring stays on
  a block that is gone.
- The parts picked in the map and the items opened in the list are one state in
  `ContextContents`. A list keeps it while it closes, so it does not change
  during the motion, and drops it when its category opens again.
- An opened category lists its items (`ContextEntryList.tsx`). The route returns
  at most 50 per category, the largest ones, so "Newest" orders those and the
  heading says how many were left out. Reads, edits and writes of the same file
  share one row that keeps every call and stays open when a larger one arrives.
  Searches, folder listings and scripts keep their own rows, because their label
  is only the path they looked in. Message IDs start with their creation time, so "Newest"
  sorts by ID without loading messages.
- An opened item loads its messages with `useFullSessionMessages`, always from
  OpenCode: the chat may not have loaded them, and loaded pages omit long tool
  output. A tool call is found by its call ID. Prompts and replies have no such
  ID, so `contextEntries.ts` matches the label OpenCode cut from their text. An
  item without a message, such as the base prompt, does not open. From the
  detached panel, "Go to message" asks the main window, which owns the chat.
- `useSessionContextReport` reads the route when the context fill changes
  (`contextFillVersion`), 300 ms after the last change, and shares one request
  between the panel and the Work Status meter. The read starts no location: the
  route uses the session's only when it is already running. A failed read keeps
  the last report and offers Retry. It is also repeated when the server
  reconnects or the reader is shown again. An OpenCode without the route fails
  the same way, since the client drops the status of an empty 404. A report is hidden
  when both the fill and the last finished compaction (`contextEpoch`) differ from
  the ones it was read for: a compaction, or a rewind past one. The compaction
  alone also changes when older history loads, and the report still holds then
  and takes over the compaction found.
  No report is shown once a rewind leaves no measured reply. Reads wait while a
  sent prompt is not yet echoed, because sending after a rewind cuts the local
  messages at once and OpenCode commits the rewind before it echoes the prompt.
  The panel's total, cache hit and cost do not depend on the report.
- The panel prints a context limit only when the model exposes one; the
  percentage may still use the store's default. The compaction tick is hidden
  after a compaction when the session's model differs from the report's, because
  the trigger belongs to the other model's limit. It is also hidden while
  automatic compaction is off, because OpenCode reports the trigger either way.
  The panel reads that setting from the folder's synced config, not into the
  report, which is kept until the context changes. An empty config counts as not
  loaded yet and hides the tick.
- OpenCode returns at most the last 200 requests. A full answer may have lost
  older ones, so the chart then shows no request numbers. The chart is a slider
  for keyboard and touch, so its values do not need a mouse. It is a time axis
  and stays left to right in every language, which also keeps the arrow keys
  moving with the bars in WebKit.
- `ContextTrims.tsx` shows what the Magic Context plugin cleared, from
  `GET /api/magic-context/:sessionId` (`packages/web/server/lib/magic-context/DOCUMENTATION.md`).
  Nothing shows without the plugin, and a failed read says so. It is read again
  with each new report. A trim is matched to OpenCode's request by message ID and
  its sizes are the measured prompts of that request and the one before
  (`trimDay.ts`). A trim whose request still grew is no visible drop, so its
  summaries go to the next one. The chart shows the last day with a trim, one
  step per request, so its time labels are not evenly spaced in time. It says
  "Recent trims" when that day is not today or its start is missing. Original
  messages load 100 numbers at a time.
- Session Totals counts only the messages before a rewind point, like Raw
  Messages. Its token figures are the server's totals for the whole session.
- Session cost prefers the live session total because loaded messages may be
  only a history tail. Their sum is temporary until the live record arrives;
  persisted snapshots omit that total.
- Raw rows use message-record identity, which sync replaces when parts change,
  so unchanged rows stay stable. The records are read only while Raw Messages is
  open. Context-fill subscribers update only on fill changes;
  the rail tooltip mounts its all-session cost reader only while open.
- Raw previews show message-id suffixes because the prefixes are shared. Text
  remains React-escaped, and zero token counts remain visible before streaming.
- The header leaves context usage to the inline Work Status card's Context
  section (the overlay form leaves the chip in place), and leaves an open session's branch to the line under the message box. Hiding the
  card or its Context section restores the header's context readout. That
  readout adds the total cost, subagents included, only when it is above zero:
  a session without pricing keeps the compact chip (#5975). Its tooltip
  separates session cost from recursive subagent cost. The live cost
  subscription stays in a leaf so cost updates do not re-render the header's
  context controls.
- Session-tab seeding waits for a complete session list. Multi-run lanes share
  one preview tab. Active-tab reveal leaves room for edge fades so hover
  controls remain readable; physical scroll geometry accounts for negative RTL
  scroll offsets. Activation colors snap to avoid suggesting a slow switch.
- Rename retains the requested session id across activation and session changes.
  A stable field ref selects text once; menu focus restoration yields to that
  field. VS Code begins editing after menu closure returns focus.
- Native window-control clearances and height floors stay in physical pixels
  because interface font scaling must not place content under traffic lights.
  The headers themselves grow with the scale. Main, mini-chat and context panel
  windows send the measured height to macOS Electron
  (`useTrafficLightHeaderHeight`), which shifts the native traffic lights down
  to stay centered on the titlebar controls. The main window's control row
  reports only once the header has published `--oc-header-height`: before that
  the row has the stylesheet's fallback height. RTL mirrors layout while native
  controls remain on their physical edge.
- The titlebar control cluster mounts once above the sidebar and header. Both
  reserve its measured footprint, including overflow through scrollWidth; its
  width is capped to the sidebar so larger interface text cannot cover the chat.
- The sidebar resize target occupies the first four pixels of the chat or left
  panel so the sidebar scrollbar keeps its full hit area. The open sidebar
  needs no extra gutter. Closing it restores the outer window inset.
  It sits outside the clipped sidebar and cancels its width with a negative
  margin, so dragging and opening use the same sidebar width.
- The chat frame clips the theme backdrop to its own corners, including
  the docked work-status column. The layout wrappers
  allow the panel shadows to paint over the sidebar. The left and bottom
  slots still clip moving content, extending only the sidebar-facing edge
  for the shadow.
- Sidebar content stays mounted while closed and skips rendering after its close
  animation. Only its content landmark becomes inert; the surrounding column
  keeps its accessibility state, avoiding transcript accessibility reserialization.
- A sidebar drag resolves its overlay once and invalidates that reference on
  disconnection. Its local width override leaves React's maxWidth intact and
  clears only when the stored width and root variable commit together. Closing
  the sidebar mid-drag must release the drag even after its handle disappears.
- Sidebar transitions remain in classes so reduced-motion styles can override
  them. Hover peek leaves the column at zero width and accepts only a mouse;
  a file or selection drag at the edge is not a peek.
- Peek detection measures the edge below the titlebar without an intercepting
  element. Portalled menus and focused rename fields hold the sidebar open;
  matching roles inside the app root do not, because ordinary page controls use
  them too. Document exit handles a sidebar that slides under a stationary pointer.
- Project actions share one runner above header, dialog and palette, preserving
  output watches across views. Run observation is reference-counted, detects
  other clients' runs and pauses while hidden; a running action wins the header
  pick so its Stop control remains reachable.
- Action settings and trust belong to the project, while execution and discovery
  use the session checkout. Session lookup uses the store's own directory key
  normalization to avoid Windows path mismatches. Transient fetch failure retains
  known actions, and an unavailable saved pick falls back to the first action.
- A run an agent started through its tool comes from the server's listing with
  `agentSessionId` in its purpose; the run carries `startedByAgent` while it runs,
  and the header, menu and dialog mark it, so the user does not start a second
  copy. The user can still stop it from here.
- Repository actions require shared-setup trust before execution; declining runs
  nothing. The action chooser sets its highlight only on opening so updates
  cannot move the user's selection.
- Auto-discovery collects announced addresses without guessing one from a command.
  It waits for staggered servers, opens a sole candidate and offers multiple
  candidates. While offering multiple candidates it keeps listening so late
  servers remain selectable; opening a sole candidate ends collection.
- The host talks to a sandboxed shell that confines its child with `frame-src`
  to the entry URL or, for relay documents, no network frame at all. The shell
  accepts one hello and stops forwarding on a second child load. A sandboxed
  frame's origin and contentWindow alone cannot distinguish a remote successor.
  Payloads cannot choose another guest, overlay entry or directory;
  overlay children inherit their owner's actual directory. Paused or unapproved
  guests keep frames and effects down, including teardown toasts.
- Only the rail panel consumes parked items and clears badges. Strict Mode's
  second mount effect preserves the first consumption; off-screen execution
  neither consumes items nor clears badges, retains generation answers or
  acquires a microphone. Visible entries use panel/page entries; hidden execution
  prefers background.entry with panel.entry as the compatibility fallback.
- Closing the rail zone drops the item handed to its panel, so a reopen hands
  `null` instead of a stale item. Switching tabs, covering the panel, or the
  fit arbiter closing the zone to make room and giving it back keeps it;
  the mobile drawer does not pass `panelOpen` and keeps its item.
- A new guest document retires the previous document's generation waiters.
  Answers arriving after a document leaves are retained for the next listening
  frame. File delivery and command registration wait for hello; theme
  and session pushes cannot reload a file editor's contents.
- Catalog reparse alone does not request a new account. Package changes reload
  ordinary frames, but file editors defer them until reopening to preserve
  unsaved edits. Scoped authentication renews on navigation after expiry while
  healthy documents keep their in-memory state.
- Project switches retire header callbacks while mounted workspace observers and
  unrelated requests survive. Strict Mode reattachment precedes unmount cleanup;
  OAuth polling stops only when the frame truly leaves, so re-rendering during
  authorization cannot lose its result.
- A frame starts an agent turn only from focused user interaction inside that
  frame. Window activation alone is insufficient. A microphone ticket retires
  permission requests after closure, while active audio may continue behind
  another tab until the document, grant or extension ends.
- Shared extension surfaces acknowledge every received frame after attempting
  drawing, including decode failure, because withholding acknowledgment blocks
  later frames. Input batches and clipboard reads preserve socket order; copy
  reads after its chord and paste sends text. Focus suppresses host shortcuts,
  hover alone never takes agent control, and touch cancellation releases buttons.
- An unseen shared picture unmounts so it holds no socket and the service can
  idle; its docked extension page stays mounted. Page thickness respects its
  minimum and half-panel limit so the picture remains visible. Mobile popovers
  use modal sheets and close through user dismissal or an overlaid host dialog.
- `GuestBlockPopover`, mounted once by `GuestHosts`, draws the block that
  `useGuestBlockPopoverStore` asks for: the extension's block in
  `GuestPopover` (or `GuestPopoverSheet` on the phone) anchored to the host
  element that opened it, which is the popover's owner, so the shared
  controller, Escape, outside-click, owner-scroll and modal rules apply. The
  block call carries `placement: 'popover'`, so `PluginPane` and the machine
  bridge refuse `answerBlock` and accept `closePopover` for that block's name
  only. A machine's extension mounts `MachinePluginPane`. Both panes are
  pinned to the session and directory of the chat that opened the block. When the opener
  stands for a link, a host row under the frame shows the link and opens it
  through the route a click on it would have taken. The popover opens below
  the opener with its edge on the opener's starting edge (`align: 'start'` in
  `positionGuestPopover`), so it stays over the reply column.
- A focused `GuestPopover` gives the frame focus when it loads, unless the user
  moved focus elsewhere in between, and never before: focus given to an iframe
  before its document exists does not reach that document, and focusing the
  same iframe again does nothing, so Escape would stay without effect.
- The frame shell (`guestFrameShell.ts`) hands focus to the guest's own
  document through `contentWindow.focus()` when the shell receives focus or
  the guest loads. Focusing the guest's iframe element from the shell leaves
  the guest document without focus, so keys such as Escape would stop in the
  shell.
- VS Code owns its work-status column without mounting ContextPanel. Its
  bootstrap catches up with connection state posted before listener registration
  and completes only after live provider and agent loads; persisted catalogs
  cannot mark a cold start complete.
- With VS Code session tabs enabled, the sidebar uses the compact session list
  at every width and mounts no chat. The editor chat waits for its own session
  directory before selecting the restored session or a notification's reply.

## Decisions

### Why the header keeps the cost split in the tooltip

The total fits beside the context percentage. Keeping the session and
subagent breakdown in the tooltip keeps the header compact.

### Why lazy surfaces and not eager imports

Git, files, diffs, walkthroughs, settings and guest hosts load on demand because
their editor and view dependencies otherwise enter the startup graph. Successful
loads stay mounted where state must survive, and failed settings or surface
loads close so the next open can retry.

### Why movable keep-alive panes and not remounts

A closed side chat keeps its transcript mounted but inactive for 30 seconds,
because mounting a chat costs over 100 ms on the click. It goes sooner once a
reply it has not shown ends: kept, it would reopen on its old visit, at the end
of that reply instead of its start. Its composer still goes
once the panel has closed, so nothing hidden takes keys, focus, inserted text or
a newer draft. The whole chat goes at once when the main chat shows its session,
because the composer of a panel still sliding away holds the draft that chat is
about to read.

After a reload the side chat's first open was blank until its messages arrived,
and loading them early alone moved the whole build of the chat into the click.
`useMountedSideChat` loads the last side chat's messages 1.5 seconds after its
project opens and then, at a quiet moment, mounts it in the same closed state. It
reads its messages once and follows nothing until it opens. Every time a closed
chat goes, it is prepared again the same way: after the 30 seconds, after a visit
to another project, after the main chat showed its session, and after each reply
it has not shown, so that it stands at the start of that reply. Only one chat
waits this way, never one on another machine or in a stopped space.

Editors, terminals, walkthroughs and extension pages retain undo, sessions,
reading position and unsent form state in one detached host element. Moving
that element between zone bodies preserves their React state; moveBefore also
preserves DOM state where supported, while Electron webviews still reload on moves.
A pane's host element leaves the page before its content is cleaned up, when a
side chat has no size left to save its reading place from. `BeforeChatLeaves`
saves it before the commit changes the page. Removing the host last also kept
the place, but measuring mid-commit restyled the leaving chat on the click.

### Why a file editor keeps a slot per folder only for live frames

Each chat has its own folder, and the one `FilesView` followed it, so leaving a
chat dropped its draw.io or extension frame with the zoom, page and undo
history. `showFolderEditor` (`keptFileEditors.ts`) now leaves such an editor in
a hidden slot and gives the next folder a new one. Text files and previews still
share the slot, as they restore their place without a frame. At most
`KEPT_EDITOR_FOLDERS` folders wait hidden, because each can hold a whole
diagrams.net page; the one left longest ago goes first, with its unsaved canvas
edits.

- Slots render in the order they were created. Reordering keyed children moves
  their DOM nodes, and a frame that moves in the document reloads.
- A waiting view is `parked`: it stays on its own folder, ignores line jumps and
  close prompts, and saves nothing until its chat is back, when a waiting
  automatic save starts again.
- `FileEditorSlotPane` takes focus out of a hidden slot. `inert` alone does not:
  Chromium leaves the keyboard with a cross-origin frame that had it.

### Why an inactive extension pane is transparent and not hidden

An extension pane is a sandboxed cross-origin frame. Hidden with `display: none`
or `visibility: hidden`, Chromium treats it as not shown: on desktop the first
frame after switching back is the empty host surface (a blank flash, #6087),
and a frame mounted while the window was minimized stayed blank on every later
switch. `guestPaneVisibility`
(`guestPaneVisibility.ts`) keeps the inactive pane at `opacity: 0` with
`pointer-events: none` and `inert`, so it takes no clicks, focus or screen
reader attention, and Chromium still throttles its frame (no animation frames
while hidden). Measured in a dark-theme desktop window, switching between an
extension and Files or Context: 16 blank frames over 8 switch cycles with
`display: none`, none with `opacity: 0`; `visibility: hidden` passed the plain
switches but kept the frame mounted while minimized blank. This covers
extension panes docked in the desktop layout. A browser without native `inert`
(older WebKit, iPadOS 15) falls back to `display: none`, because
`pointer-events: none` alone would leave the frame in the focus order and the
accessibility tree. Built-in tabs are host React views and keep `display: none`;
the Browser tab keeps `invisible`; hosted mobile and Capacitor hide extension
panes in `MobileWorkspaceDrawer` with `hidden`.

### Why conditional measurements and not resize state on every frame

Zone area enters React state only while expansion or a binding ceiling needs it.
Sidebar-animation changes otherwise wait for settlement, avoiding repeated
renders of surfaces whose chosen size cannot change.

### Why direct drag styles and not inherited variables

Resizing writes the slot and card dimensions once per frame with transitions
disabled, measures once at drag start and holds dependent layout work until the
stored size commits. Inherited size variables would restyle the entire surface
on every pointer frame; interpolated updates would trail the pointer.

### Why a drag shield and not a document cursor

A window overlay supplies the cursor and intercepts embedded pages that would
swallow pointer events. Window-level release, cancel and blur handlers end the
gesture because capture alone can fail over iframes or disappear with a handle.
The file tree column's own width grip ends the same way: the tree ignores the
pointer while that grip is held, so a release lost to another window would
otherwise leave the tree dead until reload.

### Why the context message list shares the panel scroller

The summary and raw messages scroll together. Long lists measure the summary's
offset and each mounted row, retaining expanded JSON and keyboard focus outside
the visible range. Keeping all the previews mounted made every panel transition
restyle thousands of elements. A closed panel stops reading message updates
and catches up when opened.

### Why a critically damped spring for ContextPanel and not a 180 ms CSS ease-in-out transition

`ContextPanel` drives its outer slot size on `panelFrameLoop` with a critically damped spring (`bounce: 0`, duration scaled by `sqrt(width / 480)` clamped to `0.13s–0.23s`), keeping the inner card at its open width and fading opacity only across the last 15% near closed (`panelOpacity`). The fade is on the panel and the overlay stays mounted because, with an accessibility client attached, changing the card's own style or its children makes Chromium serialize everything in the card again: for a side chat of 2,300 elements 10 ms per opacity change and 12 ms for an inserted overlay, against under 1 ms for the panel's opacity and the overlay's `pointer-events` (2026-12-26). Mid-flight retargeting preserves velocity, a transparent overlay blocks pointer events while the card moves without flipping inherited `inert`/`pointer-events` mid-flight, and `content-visibility: hidden` skips the closed card at rest. In the desktop app a card holding a loaded browser page (`browserPagesZone` in `zoneHosts.ts`) is not skipped, because Chromium gives such a page no frame, and one created there no size, so agents could not use it. A 180 ms CSS `cubic-bezier(0.4, 0, 0.2, 1)` transition had a sluggish start, only ~10 frames across 640 px, an abrupt stop, and linearly faded the card across the whole travel.

### Why the sidebar's resize handle hides and does not unmount

The gaps beside the sidebar follow the handle (`.oc-sidebar-resize:not([hidden]) + div`).
Adding or removing the handle made the browser recheck everything after it,
2,600 elements when the sidebar opened. `hidden` reaches only the elements the
selectors name.

### Why settled interactivity and not immediate inert toggles

A side card that skips rendering while closed never becomes inert
(`useZoneCardRest`). Skipped content takes no clicks, focus or screen reader
attention already, while `inert` is inherited: toggling it restyled every
element in the card, 3,800 for the Git panel with one open diff, once after
opening and again after closing. A transparent layer over the card takes the
clicks while it moves, in both directions. `inert` stays on cards that keep
rendering while closed: one holding a loaded browser page, the `center`
variant, and every card in a browser without `content-visibility`. The left
sidebar's content follows the same rule (`Sidebar.tsx`).

Where it applies, most surfaces enter and leave inert after animation, keeping
inherited restyles and accessibility work out of its first frame. CodeMirror
enters interactively in the same commit as DOM reattachment and leaves with
detachment at settlement; separating these operations causes expensive
accessibility rebuilds. Rendered files follow the ordinary deferred path, and
self-focusing surfaces wait for interactivity. Inert alone supplies
accessibility hiding without a second pass.

### Why a separate focus target and not focus on the zone

An empty target outside the inert card receives opening focus. Focusing the
zone itself activates descendant focus-visible selectors across a large tree.

### Why clip overflow and not a hidden scroll container

The right slot clips both axes so tab reveal cannot scroll its wider hidden
content sideways. A size data attribute conveys
the target size without an inherited CSS variable that restyles descendants.
The zone and its card take their size as literal widths for the same reason:
the zone's size used to be an inherited custom property, and every expand or
collapse restyled the whole surface inside, 10,000 elements for the Git panel.

### Why local titlebar width publication and not a root variable

The changing control-cluster width is published only to its two spacer readers,
including readers that mount later. Sidebar open width and header height need
root publication, but only when their settled value changes, because inherited
root variables restyle the entire transcript. ResizeObserver supplies header
height directly so sidebar animation does not force layout reads.

### Why native header drag listeners and not React bubbling

Portalled toolbars sit in the header DOM while their React events follow a
different ancestry. Native listeners cover the header's empty drag regions
without taking buttons, fields or strips that already own their gestures.

### Why zone drags use pointer capture and WindowMouseSensor

Releasing a pointer outside the window without capture drops the release event
and leaves `useZoneDragStore.drag` populated until reload. Header drags and
drag-out gestures capture the pointer once the overlay opens, check the primary
button mask on every move, and cancel on Escape, window blur, pointer cancel,
hidden document or unmount. Both place the surface by the release coordinates,
because a release can land away from the last move; `pointerup` arrives before
the `mouseup` or `touchend` on which dnd-kit finishes the gesture. Tab strips,
the header's session tabs included, and the context rail pair `TouchSensor` with
`WindowMouseSensor` because `@dnd-kit/core`'s stock `MouseSensor` ignores window
blur and moves arriving with no button held. A mouse drag starts only from a
press inside the dragged element (`isPressInside`): React hands a portalled
menu's events to the tab that rendered it, so the press that closed the menu
used to drag that tab. macOS reports a control-click as the left button; it opens
the menu and starts no drag (`isPrimaryPress`). The sidebar's row sensors share
both checks and also take a press on a section's header while it is pinned
outside its section (`isInZoneHeaderOf`). The strips' `TouchSensor` has neither
check. After a cancelled drag `WindowMouseSensor` swallows only the click that
follows its `mouseup`; an earlier click came from the keyboard.

### Why one native no-drag region for the session tabs

Electron can count a tab's no-drag rectangle even where the scroller clips it.
While the tabs overflow (`data-tabs-overflow`), the scroller supplies one
bounded native region so hidden tabs cannot block window dragging in the
sidebar. The region is inherited, so the tabs' content element, which is as wide
as all tabs and moves with the scroll, resets it along with the tabs; otherwise
its unclipped box takes the sidebar's top strip back. The gaps between
overflowing tabs belong to the same region and do not move the window: macOS
keeps a scroll over a drag region from reaching the page, so gaps with drag
regions of their own stopped the strip scrolling whenever the pointer was
between two tabs. The header around the strip still drags. A strip that fits has
nothing to scroll, so it keeps per-tab regions and its gaps drag through the
header. Tab controls keep their no-drag class for the header's gesture handler.

### Why the tab strip clips its content and not only its viewport

A dragged tab is translated inside the scroller, and that translate counts
toward the scroller's scrollable overflow. Edge auto-scroll then chased it:
scrolling moved the tab further under the pointer, the tab's larger translate
extended the range again, and the bar slid away indefinitely before snapping
back on release. The tabs sit in one content element that clips to their own
width, so the scroll range stays at the last tab and auto-scroll stops there.

### Why the lead mark sits before the title and not at the tab's end

The one-line sidebar row puts the flag before the title, and the tab is a
one-line row, so the mark sits on the same side in both places. It goes after
the project icon rather than in its slot: the close button takes that slot on
hover, so a flag there would push the project identity aside or vanish under
the close button.

### Why grouped hidden settings and not a visible allowlist

A hidden set lets future surfaces appear for existing users. The editor retains
unavailable registry entries so runtime differences do not erase choices, and
its keyboard bridge forwards arrows that the popup stops before dnd-kit sees them.

### Why a virtual file tree and not every expanded row

Only nearby rows enter the DOM, keeping large repositories' restyle and
accessibility work outside zone-opening animations. Dragged, focused and
animating rows remain mounted to retain dragend delivery, focus and continuity;
the virtualizer owns anchoring, so browser scroll anchoring stays disabled.

### Why the tree hook returns rows and not the virtualizer

React Compiler skips `useVirtualFileTree`, which calls `useVirtualizer`, but
compiles `SidebarFilesTreeContent`. Reading `getVirtualItems()` from the stable
virtualizer object inside the component let the compiler cache the row list,
so a rerender the virtualizer asked for drew the old rows: the tree stayed
empty after its tab came back. The hook hands the component values that change
with the range (`virtualRows`, `totalSize`) and the stable `measureRow`.

### Why a zero row height keeps the last size and not the measurement

An inactive context tab hides its pane with `display: none`, and the rows'
ResizeObserver then reports a height of 0. Cached, those zeros stacked every row
at the top of the tree once the tab came back, and the shared measured height
fed 0 into the estimate of rows never mounted. A row is never 0 px tall while
shown, so a 0 measurement keeps the row's cached size (or its estimate).

### Why remembered tree widths and not mounted-row widths alone

Widths remain keyed by path while rows leave view so horizontal scroll cannot
snap back. Width writes wait a frame outside ResizeObserver; row changes prune
old paths and remeasure from the pane width, restoring clamped scroll before
paint. Virtualization waits for its scroller, new rows use measured heights,
and selected files reveal once after ancestors load and the tree is visible: a
row already on screen keeps its position (a partly clipped one is nudged into
view), while a row off screen lands centred.

### Why independent cached listings and not resetting the tree

Per-root cached children survive close and reopen, with independent state
references and synchronously retained loaded-path metadata. Cache reads reflect
user attention for LRU eviction; render writes do not. Unpopulated roots leave
on unmount, while populated roots retain their data. Refresh keeps visible
children, loads parents before children with bounded concurrency and invalidates
stale scopes; cancelling a queue still allows started same-scope reads to cache.
File changes reload visible eligible listings and invalidate hidden ones for
their next expansion, preserving unrelated folders.

### Why native drag recovery and not delayed draggable activation

File rows stay draggable because Chromium fixes eligibility on the first mouse
move. A targetless micro-drag ending near its origin becomes exactly one click,
and drops within that slop cannot move a neighboring row. One native drag at a
time permits shared drag state; drop-time data must match the recorded source
so an abandoned gesture cannot move an entry. Search results only attach to
chat, and touch retains scrolling and opens pinned tabs without double-click.

### Why row-local menus and precomputed Git marks

Each row owns menu state so opening one menu leaves sibling renders unchanged.
Git path and directory marks are indexed per status update so rendering each
node does constant work, even in deeply expanded repositories.
