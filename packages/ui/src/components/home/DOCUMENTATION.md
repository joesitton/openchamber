# Home

## Ownership

Home is a full-window page over the app: every session in a list, and cards for
those that need the user, are busy or finished lately. The cards come in two
views, and the last one chosen stays. Overview shows small cards with what each
session works on. Cards shows a sideways row of wide ones, each with its live
conversation. A card or a row opens that session's chat inside Home, so the user
can answer and go on to the next one without leaving. Home opens from the title bar (`TitlebarLeftControls.tsx`), which
stays in view without the sidebar, from the first entry of the sidebar's Pages
section, with the `toggle_home` shortcut and from the command palette, on desktop
and web. It never opens by itself. The phone and VS Code have none.

- `lib/home/homeSections.ts` decides which session goes in which list and which
  get a card. Pure.
- `lib/home/homeTask.ts` picks what a busy card says the session works on. Pure.
- `lib/home/lastWords.ts` takes the last paragraph or list item of a reply as
  plain text. It skips code, UI blocks, tables and headings. Pure.
- `lib/home/homeReading.ts` turns messages into what a card shows: the agent's last
  words, what the user asked since the last to-do list, and the steps, files and
  changed lines of the last turn. Pure.
- `hooks/useLastWords.ts` reads the newest messages of the sessions that have a
  card or are open.
- `useHomeSections.ts` gathers the facts from stores the app already keeps.
- `HomeLevels.tsx` lays out both views and the switch between them. `HomeCard.tsx`
  is a small card, `HomeWideCard.tsx` a wide one and `HomeChat.tsx` the opened
  chat. `HomeCardParts.tsx` holds the header, task, step and footer all three share,
  and `useHomeCardText.ts` finds the words for them.
  `styles/home.css` styles them.
- `HomeTranscript.tsx` is the conversation of a wide card: the chat's own
  `MessageList` without a message box.
- `stores/useHomeViewStore.ts` keeps the view, the time Recent covers and the chat
  options of each session, on this device.
- `homeMorph.ts` runs a change of view as a view transition.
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
  Overview beneath. `toggle_live_edits` changes only the session opened in Home, and
  nothing while none is open.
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
- Every session that needs the user or is busy has a card. In Overview so has every
  session that finished in the time chosen beside Recent, two hours at first. Cards
  leaves those out while any other session has a card. The Recent list stops at 50.
- Active cards keep their places while sessions work: a newcomer goes last
  (`inHeldOrder`). The list is sorted by time.
- A busy card shows the to-do item under way, or the user's message when it is
  newer than the list. A message under 16 characters, such as "yes", is skipped.
  A question takes the place of both. A wide card and the opened chat show only the
  to-do item, because the message is in the conversation right below.
- The line under a card's header is the to-do list, one segment per item. State and
  time stay at the start of the footer and the totals at its end, in every state.
- The step line shows what the agent says a command is for, never the command: it
  can hold secrets. Without that it names the tool and the file. After a reload it
  says Running until the next step starts.
- Last words are read four sessions at a time. A stopped session is read again
  only when it changes, a running or failed read at most every 15 seconds.
- A read takes 20 messages. Until it has the start of the turn and either a to-do
  list or a message of the user, it goes on to older ones, up to 200, or to the
  newest message of the read before, which it then builds on. Every step of an
  agent is a message, so the user's own is soon far back. Past 200 a card has no
  totals, because they would be too low.
- A message another session sent starts a turn, but it is not shown as the user's.
- A session's row and card light together, and only while the pointer or the
  keyboard is on one of them. The pointer takes over from the keyboard only when
  it really moves: scrolling the list under a resting mouse also fires
  `pointerover`.
- Up and Down go to the nearest card in the next row, and by one in the list. In a
  card's conversation and on a menu button the arrow keys belong to that control.
- Closed, Home costs nothing: its content unmounts.

### Wide cards

- Only cards in the row's view, or within half its width, have their conversation
  (`hooks/useNearView.ts`). Beneath an opened chat none of them follows the stream.
- A card holds its messages while it shows them (`hooks/usePeekedSessionMessages.ts`).
  Without that the cache drops an idle session after five minutes. It loads them the
  way the chat does, which also closes a step OpenCode left open in a stopped turn.
- `pickRowCards` decides which cards the row has, for the row itself and for
  `useLastWords`, so messages are read only for cards that exist.
- A click on the card opens its chat. A click on a control in the conversation does
  what it does in the chat, and one that ends a text selection does nothing.
- A plain wheel over the conversation scrolls that, and elsewhere it moves the row
  (`hooks/useSidewaysWheel.ts`). Steps under 40px come from a trackpad and move it
  at once. A mouse sends larger ones, so the row glides to where they add up to.
- Any number of cards can be in view, so a card counts as the chat a panel belongs
  to only from a click in it (`useHomeChatPanels` with `'onClick'`).
- The menu in the header sets how much this session shows on Home, in its card and
  its opened chat. The main chat and its settings stay as they are:
  `ChatViewOptionsContext` in `components/chat/chatViewOptions.ts` wins over the
  app-wide options for every transcript inside it. It carries a source to subscribe
  to, not plain values, because `useViewOptionPlace` reads the row the user is on
  before a change is drawn.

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
