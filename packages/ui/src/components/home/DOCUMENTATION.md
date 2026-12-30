# Home

## Ownership

Home is a full-window page over the app: every session in a list, and cards for
those that need the user, are busy or finished lately. A card or a row opens that
session's chat inside Home, so the user can answer and go on to the next one
without leaving. Home opens from the title bar (`TitlebarLeftControls.tsx`), which
stays in view without the sidebar, from the first entry of the sidebar's Pages
section, with the `toggle_home` shortcut and from the command palette, on desktop
and web. It never opens by itself. The phone and VS Code have none.

- `lib/home/homeSections.ts` decides which session goes in which list and which
  get a card. Pure.
- `lib/home/homeTask.ts` picks what a busy card says the session works on. Pure.
- `lib/home/lastWords.ts` takes the last paragraph or list item of a reply as
  plain text. It skips code, UI blocks, tables and headings. Pure.
- `hooks/useLastWords.ts` reads the newest messages of the sessions that have a
  card: what the agent said last and what the user asked since its last to-do list.
- `useHomeSections.ts` gathers the facts from stores the app already keeps.
- `HomeCard.tsx` draws a card, `HomeChat.tsx` the opened chat and
  `HomeSessionTime.tsx` the time both show. `styles/home.css` styles them.
- `hooks/useHomeDismissal.ts` closes Home, remembers what to do afterwards and
  lets the close-tab command close it. It forgets the last exit on every open,
  because the shortcut closes Home without going through it.
- `HomeView.tsx` owns the dialog, the keys, the list and which chat is open. Focus
  goes back to where it was only when Home closes without going anywhere.

Overview remains the page for working through what waits, looks done or can be
cleaned up.

## Invariants

- Home is a layer, not a page: `isHomeOpen` is separate from the page flags, the
  chat or page beneath stays mounted, and closing returns to it as it was.
- Whatever the user opens outside Home closes it, at the place that opens it: the
  page and Settings setters, `closeMainSurfaces`, `openSession`, the command
  palette and file search. Nothing infers it by comparing state, because opening
  what is already beneath Home changes no state. `openContextSurface` does not
  close Home: a running project action calls it too.
- Panel shortcuts and menu items go through `lib/workspace/togglePanel.ts`. From
  Home they only show a panel or the sidebar, never close one the user cannot
  see.
- While Home is open the keys of the chat beneath do nothing: `hasOverlayOpen` in
  `useKeyboardShortcuts.ts` stops typing from reaching its composer and Escape
  from stopping its run. Approval keys answer only a request in the chat opened
  in Home (`usePermissionResponse.ts`), wherever in Home the focus is and also with
  Overview beneath.
- `classifyOverviewSession` decides what needs the user and what is busy. Home
  differs from Overview in four points: a finished reply nobody read is under
  Recent with a green dot, not under Needs you. A failed check or a conflict on a
  pull request is a red mark on its session, not a reason to be under Needs you:
  week-old failures filled the page. A session that is busy only because it waits
  for a subagent, a timer or an extension is under Waiting, not Running. And Home
  follows every session touched in the last two weeks also with In work on.
- "Asks you" is a permission, a question or a reply that `isWaitingOnYou` marks.
  That mark exists only while a feature asks for it, such as next-step
  suggestions; without it a question in plain text is not known to be one.
- Home reads pull requests a session links, not the branch of its worktree.
  Overview reads those too, which takes a request per worktree.
- Every session that needs the user or is busy has a card. Recent has up to eight
  cards of sessions touched in the last two hours, or the last eight sessions when
  there would be no card at all. The Recent list stops at 50.
- Active cards keep their places while sessions work: a newcomer goes last
  (`inHeldOrder`). The list is sorted by time.
- A busy card shows the to-do item under way, or the user's message when it is
  newer than the list. A message under 16 characters, such as "yes", is skipped.
  A question takes the place of both.
- Last words are read four sessions at a time. A stopped session is read again
  only when it changes, a running or failed read at most every 15 seconds.
- A read takes eight messages. While they hold neither a to-do list nor a message
  of the user it goes on to older ones, up to 200, or to the newest message of the
  read before, whose answer then still stands. Every step of an agent is a message,
  so the user's own is soon far back. Past 200 the card shows the agent's words.
- A session's row and card light together, and only while the pointer or the
  keyboard is on one of them. The pointer takes over from the keyboard only when
  it really moves: scrolling the list under a resting mouse also fires
  `pointerover`.
- Up and Down go to the nearest card in the next row, and by one in the list.
- Closed, Home costs nothing: its content unmounts.

### The opened chat

- It is the app's own `ChatView` pinned to one session, as in the side panel, not
  a second chat. Drafts, models, questions and approvals behave the same. One is
  mounted at a time, keyed by session.
- It counts its session as seen (`useMarkChatViewed`, shared with the side panel)
  while the window has the user's attention.
- Escape and a click beside the chat go back to the cards, and Escape there closes
  Home. An open menu or list in the composer takes Escape first. Escape does not
  stop a run here; the stop button does.
- The cards stay mounted and inert beneath, so they keep their scroll position.
- A click beside the chat counts only when the press began there too: a text
  selection dragged past the edge also ends in a click on the backdrop.
- A file, diff or terminal opens in the side panel, which Home covers. When a
  click in the chat opens a panel, Home closes to the same session in the main
  chat (`hooks/useHomeChatPanels.ts`). A panel an agent opens by itself does not,
  so only a panel opened while the click is being handled counts. Code that opens
  one later, after a request, takes `homeExitOfClick()` at the click and calls it
  once the panel is open: file and commit links, a command run in the terminal and
  the two review actions. It does nothing when that chat is no longer the one
  shown. New code that waits before it opens a panel needs the same.
- A changed-file chip names the session of the card as the one the Diff panel
  shows (`useOpenTurnDiff.ts`), because that becomes the main chat with the same
  click, also when the chat in Home went on to a subagent.
- Opening a fork closes Home (`sync/show-forked-session.ts`).
- The main chat can hold a message box for the same session beneath Home. The two
  keep one draft; see `state/useComposerDraft.ts` in
  `components/chat/composer/DOCUMENTATION.md`.

## Decisions

### Why cards and not blocks

Home first showed every agent as a block that moved in one large cube, then as a
pile of blocks on its card. It was fun to watch and said little about what a
session did. A to-do item and the current step take the same space and do.
