# Session card

One card for a session, wherever the app shows one. Small cards, wide cards and the
opened chat on Home (`components/home`) and the preview of a tab
(`layout/SessionTabPeekBody.tsx`) put it together from the same parts. A place adds
only its size and its own controls, and a new place does the same.

- `SessionCard.tsx` holds the parts: `SessionCardHead`, `SessionCardPlanLine`,
  `SessionCardBody` (with `SessionCardTask` and `SessionCardSteps`, which a place
  with a conversation uses alone), `SessionCardQuestion` and `SessionCardFoot`.
  `styles/session-card.css` styles them inside an element with the class
  `session-card` and `data-card-look`.
- `useSessionCard.ts` finds what the parts show. `useSessionCardPull` reads the
  pull request of one session.
- `lib/sessionCard/` holds the pure rules: `state.ts`, `plan.ts`, `steps.ts`,
  `pull.ts`, `words.ts` (what the messages say) and `lastWords.ts` (the last
  paragraph or list item of a reply as plain text, without code, UI blocks, tables
  and headings).

## What it shows

- Top: the project's icon, the title and where the session runs, then the context
  ring, then the controls of the place. The head works without the icon and with any
  subtitle.
- The line under it has one segment per to-do item, and is a plain line without a
  list. The body follows in this order: the item under way with its place in the
  list at the end, the user's last message, then the last two steps, newest last. A
  finished or failed session shows its reply or error there instead of the steps.
  Where the conversation is on the card there is no message and no reply.
- A question stands in an amber strip right above the footer and never replaces the
  body. The steps make room for it on small cards, in the preview and in the opened
  chat. The opened chat has no strip, because the chat's own request stands there.
- Bottom left: icon, word and time of the state. Nothing else on the card names the
  state, and `sessionCardStateOf` is the only place that decides it.
- Bottom right: pull request, steps, files, line changes, so the line changes always
  hold the end. Steps show only with `showsSteps`. Short of space the steps go first,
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
