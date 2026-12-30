# Home

## Ownership

Home is a full-window page over the app: cards for the sessions that need the
user, are busy or finished lately, a panel at the start with what happened in them,
and a message box that starts a new session. The cards come in two views, and the
last one chosen stays. Overview shows small cards with what each session works on.
Cards shows a sideways row of wide ones, each with its live conversation. Tab goes
from one to the other. A card or a row of the panel opens that session's chat inside
Home, so the user can answer and go on to the next one without leaving. Home opens from the row at the top of the sidebar, above the search
(`session/sidebar/shell/SidebarHomeRow.tsx`), which also says how many sessions
need the user (`useHomeAskCount.ts`, the same rule as Home's own count), with the
`toggle_home` shortcut and from the command palette, on desktop and web. With the
sidebar hidden only the shortcut and the palette open it. It never opens by itself. The phone and VS Code have none.

- `lib/home/homeSections.ts` decides which session goes in which list and which
  get a card. Pure.
- `lib/home/homeTask.ts` picks what a busy card says the session works on. Pure.
- `lib/home/lastWords.ts` takes the last paragraph or list item of a reply as
  plain text. It skips code, UI blocks, tables and headings. Pure.
- `lib/home/homeReading.ts` turns messages into what a card shows: the agent's last
  words, what the user asked since the last to-do list, and the steps, files and
  changed lines of the last turn. Pure.
- `lib/home/homeActivity.ts` turns the same messages into the lines of the Activity
  panel and the files edited in the last hour. Pure.
- `lib/home/homeDraft.ts` holds the new-session draft of the message box while Home
  is open.
- `hooks/useLastWords.ts` reads the newest messages of the sessions that have a
  card or are open.
- `useHomeSections.ts` gathers the facts from stores the app already keeps.
- `HomeLevels.tsx` lays out both views and the switch between them. `HomeCard.tsx`
  is a small card, `HomeWideCard.tsx` a wide one and `HomeChat.tsx` the opened
  chat. `HomeCardParts.tsx` holds the header, task, step and footer all three share,
  and `useHomeCardText.ts` finds the words for them.
  `styles/home.css` styles them, and `styles/home-card-parts.css` the parts a card
  shares with a tab's preview (`layout/SessionTabPeekBody.tsx`).
- `HomeHeader.tsx` is the headline with the switch and the close button,
  `HomePanel.tsx` the panel with Activity and Recent, and `HomeComposer.tsx` the
  message box under both views. `hooks/useComposerSlotHeight.ts` gives the height of
  a chat's message box to the CSS, so the card's footer stands right above it.
- `HomeTranscript.tsx` is the conversation of a wide card: the chat's own
  `MessageList` without a message box.
- `stores/useHomeViewStore.ts` keeps the view, the time Recent covers and the chat
  options of each session, on this device.
- `homeMorph.ts` runs a change of view as a view transition. Between Overview and
  Cards every card turns into its next form, and the wide cards build their
  conversations once it has run (`useHomeViewChanging`): building them meanwhile
  stalls the motion. An opened chat takes the focus once its card has grown
  (`homeMorphSettled`), for the same reason. Opening or closing a chat moves only
  that session's card (`onlyId`): a card with its own layer is drawn over the whole
  page, so its neighbours in the row would leave the row's clip and lie over the
  panel. The message box has one layer of its own that does not animate, so it
  stays where it is. A card lights up under the pointer through one layer over it
  (`::before`), at once and with nothing inside changing colour on its own.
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
  `useKeyboardShortcuts.ts` stops Escape from stopping its run. Text typed or pasted
  without a focused field goes to the message box in view on Home
  (`composer/editor/inputRedirect.ts`), never to the one beneath.
- Tab switches the views only from the page itself or a card. In the message box and
  an opened chat it keeps its meaning there, and on a control focused with the
  keyboard it moves the focus on. Approval keys answer only a request in the chat opened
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
- Activity covers every session with a card in Overview, in both views, so both read
  the same sessions. A turn that still runs has no finished line, whatever its last
  message says. A commit shows what the agent says the command is for, never the
  command.
- The headline counts files edited in the last hour, with a plus when a session has
  more messages in that hour than Home reads.
- Last words are read four sessions at a time. A stopped session is read again
  only when it changes, a running or failed read at most every 15 seconds.
- A read takes 40 messages. Until it covers the last hour and has the start of the
  turn and either a to-do list or a message of the user, it goes on to older ones, up to 200, or to the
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
- The row has every card Overview has, in its order: needs you, active, then
  recent (`pickRowCards`).
- A card without its conversation yet shows the chat's loading skeleton. The
  conversation is built at low priority, so the row keeps moving meanwhile.
- A click on the card opens its chat. A click on a control in the conversation does
  what it does in the chat, and one that ends a text selection does nothing.
- A plain wheel anywhere on the row moves the row, also over a conversation
  (`hooks/useSidewaysWheel.ts`). A card's conversation has no scrolling of its
  own and always shows its newest lines: it scrolls once its card is open. The row glides
  to where the steps add up to. A sideways swipe is the browser's own scrolling
  and keeps the direction it began in.
- A task sent from the message box leaves it as a spark that becomes its card
  (`homeSpark.ts`, told by `holdHomeDraft` when the draft becomes a session). It
  appears on the send button, waits there until the card exists, then flies in an
  arc and the card grows out of where it lands.
- A card's context ring fills toward the Magic Context trim point when the session
  has one before its window ends, as the Work Status heading does
  (`fillTowardTrim`). `useMagicContextTrimLimit` reads the point once per card.
- When the cards or sections of a view change, `HomeFlow.tsx` slides each one from
  where it was, fades a new one in and fades a copy of a gone one out. It goes by
  `homeFlowKey`, so a card that moves to another section travels there. A card
  that would move both across and down, such as one wrapping to the next row,
  is drawn at its new place without motion. A session sent from the message box
  counts as running until its first activity arrives (`sentAt` in
  `useHomeViewStore`; `buildHomeSections` drops it once the session's turn has
  ended, or after a minute), so its card starts in Active and never passes
  through Recent. Its
  container is positioned, for the copies.
- Any number of cards can be in view, so a card counts as the chat a panel belongs
  to only from a click in it (`useHomeChatPanels` with `'onClick'`).
- The menu in the header sets how much this session shows on Home, in its card and
  its opened chat. The main chat and its settings stay as they are:
  `ChatViewOptionsContext` in `components/chat/chatViewOptions.ts` wins over the
  app-wide options for every transcript inside it. It carries a source to subscribe
  to, not plain values, because `useViewOptionPlace` reads the row the user is on
  before a change is drawn.

### The message box

- It is the app's own `ChatInput` on the app's one new-session draft, with the
  surface mode `home`: no large draft layout, and no focus taken when it appears,
  so Tab works at once.
- The app keeps either a draft or a current session. Home opens a draft when it
  appears and returns to the session beneath when it closes, unless something else
  was opened. `isHomeDraftChange` tells the layout and the router to ignore those
  changes, so Home stays open and the address stays that of the session beneath.
- The chat beneath draws no message box while Home is open, because two would share
  the draft (`ComposerSlot.tsx`). One that records keeps running.
- After a send the box is ready for the next session with the same project and
  choices, once the server has created the one sent.
- An unsent draft comes back with the next visit, on the same server only.

### The opened chat

- It is the app's own `ChatView` pinned to one session, as in the side panel, not
  a second chat. Drafts, models, questions and approvals behave the same. One is
  mounted at a time, keyed by session.
- It counts its session as seen (`useMarkChatViewed`, shared with the side panel)
  while the window has the user's attention.
- Escape and a click beside the chat go back to the cards. Escape then goes from
  Cards to Overview and stops there: the close button, the Home button and its
  shortcut close Home. An open menu or list in the composer takes Escape first. Escape does not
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
