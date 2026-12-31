# Session card

One card for a session, wherever the app shows one. Small cards, wide cards and the
opened chat on Home (`components/home`), the preview of a tab
(`layout/SessionTabPeekBody.tsx`) and the popups of the pets (`chat/pets/PetCard.tsx`)
put it together from the same parts. A place adds
only its size and its own controls, and a new place does the same.

- `SessionCard.tsx` holds the parts: `SessionCardHead`, `SessionCardPlanLine`,
  `SessionCardTask` and `SessionCardSteps` (which a place with a conversation uses
  alone), `SessionCardQuestion` and `SessionCardFoot`. `SessionCardRequest.tsx` is the
  question strip that also answers the request. `SessionCardBody.tsx` is the
  body of a card without a conversation, with the plan that opens inside it, and
  `sessionPlanMotion.ts` moves that plan. `styles/session-card.css` styles them
  inside an element with the class `session-card` and `data-card-look`.
- `useSessionCard.ts` finds what the parts show. `useSessionCardPull` reads the
  pull request of one session.
- `lib/sessionCard/` holds the pure rules: `state.ts`, `plan.ts`, `steps.ts`,
  `pull.ts`, `words.ts` (what the messages say) and `lastWords.ts` (the last
  paragraph or list item of a reply as plain text, without code, UI blocks, tables
  and headings).

## What it shows

- Top: the project's icon, the title and where the session runs, then the context
  ring, then the controls of the place. A place can give its own icon, title and
  subtitle, as the pets do.
- The line under it has one segment per to-do item, and is a plain line without a
  list. The body follows in this order: the item under way with its place in the
  list at the end, the user's last message, then the last two steps, newest last. A
  finished or failed session shows its reply or error there instead of the steps.
  Where the conversation is on the card there is no message and no reply.
- In `SessionCardBody` the last two steps stand on the footer, below anything the
  place adds of its own (`children`), and a reply follows the message. Wherever the steps show, a new one rises from below while the one
  before moves up and dims and the oldest leaves.
- The task line of `SessionCardBody` is a button that opens the plan inside the
  card, and the open plan or its counter closes it. Neither opens the chat of a card
  on Home or closes the preview of a tab. The card keeps its height: the plan fills
  the body, its rows share the spare height, and a longer plan scrolls, opened on the
  item under way, with an edge fading only where more lies that way
  (`useScrollShadow`, so it follows a plan that changes while open). Down and Up scroll
  the open plan from its counter or from the plan itself. A plan that closes is
  shown closed before its motion is removed, so it never shows open for a frame. The bar gives
  its colours to the rail and leaves the plain divider. The tasks grow open around
  the item under way, which starts on the task line; a click during the motion turns
  it round, and reduced motion switches at once. The plan closes by itself when the
  session stops working, and stays closed when it works again.
- The last step is the same element open and closed: the plan ends above it, so it
  never moves, and no task moves when the agent goes on to the next one. When a task
  finishes, the line runs down to the next icon, which then turns blue, and a longer
  plan scrolls to it. The icons and the line between them are the ones of the to-do
  list in the chat (`chat/TodoMark.tsx`, `styles/todo-rail.css`).
- The plan button is a control of its own, so a place that opens something from the
  whole card gives the card a title button beside it and never makes the card itself
  a button (`home/HomeCard.tsx`).
- A touch screen keeps `:hover` on what was tapped last. The task line, the counter
  and the card on Home take a hover look only under `(hover: hover)`, and a tap
  lights no card.
- A question stands in an amber strip right above the footer and never replaces the
  body. The steps make room for it on small cards, in the preview and in the opened
  chat. The opened chat has no strip, because the chat's own request stands there.
- Bottom left: icon, word and time of the state. Nothing else on the card names the
  state, and `sessionCardStateOf` is the only place that decides it.
- Bottom right: pull request, steps, files, line changes, so the line changes always
  hold the end. Steps show only with `showsSteps`, and the files are a button with
  `onOpenFiles`. Short of space the steps go first,
  then the files beside a pull request. A control given as a child comes last.

## Rules

- A step shows what the agent says a command is for, never the command: it can hold
  secrets. Without that it names the tool and the file.
- Steps come from the live calls (`sync/session-live-work.ts`). Where those are fewer
  than two, such as after a reload, the calls in the messages already loaded fill in.
  With fewer than two in all the card shows what there is. A turn that has just begun
  does not show the calls of the one before.
- A pull request has one mark. A merge conflict wins over failed checks. Without
  known checks the number stands alone. Merged and closed ones do not show, and of
  several open ones the first that is blocked does. It comes from the tracked items
  the app already holds: the card never asks for one.
- The to-do list is read only while the session works or asks.
- The context ring fills toward the Magic Context trim point when the session has one
  before its window ends (`fillTowardTrim`). That point takes a request per card, so
  the preview of a tab leaves it out (`readsTrimPoint`) and measures the whole window,
  also for a session whose trim point Home has already read.
- The reply and the last words belong to the turn of the last message. A turn that
  wrote nothing shows nothing, or that it was stopped, never the answer before it.
- A session Home lists under Recent never asks: Home no longer follows a reply that
  has waited longer than the Overview does (`buildHomeSections`).
