# Agent pets

## Ownership

Small characters above the composer, one per agent of the shown session's team.
Each shows what its agent is doing; clicking one opens a bubble with the
details and any permission request or form. This folder owns the row, the
bubble and the drawings. Session records, status and requests come from sync,
rows from `work-status/useSubagentRows`, swarm membership from
`GET /api/swarm-team/:sessionId`.

Not shown on phones, in VS Code, in mini chats, in pinned columns or while the
`petsEnabled` setting is off. A browser that cannot draw them (no WebGL in a
worker, such as Safari 16) counts as pets off until a reload
(`player/drawability.ts`); one clip that fails does not. Phones, VS Code and an
app with pets off keep the Subagents section of Work Status instead; where pets
show, that section is gone (`work-status/useUnavailableWorkStatusSections.ts`).
With pets off the status text and the strip of background commands are back
too. Both read `usePetsInApp` in `hooks/usePetsShown.ts`.

## Invariants

- The shown chat's own agent stands at the composer's start
  (`OwnPets.tsx`) and rests there while idle. In a subagent's chat the main agent stands small before it, and
  clicking it goes back to its chat. The subagent whose chat is open is not
  clickable: a bubble would repeat the chat.
- In its own chat a click on the main agent opens its card
  (`MainAgentCard.tsx`). One that needs the user opens no card: the click
  collapses an open side question, which would cover the request, then reveals
  the request and focuses its panel. Right-click, or the menu key, opens the
  picker.
- Try again on a failed main agent (`retryFailedTurn`) continues the turn with
  a hidden note. The prompt is still in the chat, so sending it again would
  repeat it and its files. While that prompt is undone there is nothing to
  continue, so the button is hidden.
- Every popup is the session card (`components/session-card`) in a `PetCard`,
  356 px wide, and the picker 300 px. Without a subtitle the head is lower. An
  action sits on what it acts on: the title opens a subagent's chat, Shift+click
  beside this one, and Stop ends the footer only while the agent or command runs,
  not while a swarm member waits for others.
- Stop also ends the agents a subagent started (`stopSubagent`).
- Each kind of agent has a logo (`components/icon/AgentLogo.tsx`), and one the
  list does not name gets the general one.
- The main agent can be dragged and thrown with a mouse (`throwable.ts`,
  `throwing.ts`), also in a subagent's chat. It always lands on the composer's
  edge: standing in the chat it would cover messages. Close to its own place it
  snaps back, and where something else stands it moves to the nearest free spot
  or home. The scroll-to-bottom button keeps its spot reserved also while it is
  hidden, so the pet never covers it. It goes home when it needs the user. Its spot is kept in
  `ComposerSlot` until a reload. Movement under 5 px is still a click.
- Pets and laptops stand on a thin platform along the message box
  (`oc-pets-ledge` in `styles/design-system.css`). It lies behind the box, so
  the box's own border closes its front, and it moves up with the row when a
  panel opens. The row lies in front of the box, or the box would hide the legs
  of a sitting pet and a laptop that falls off. The box isolates its rows, so
  the laptop also passes in front of the typed text.
- A pet's shadow is made from the lowest rows of the picture on show
  (`player/shade.ts`), so it needs no clip of its own. It fades as the pet
  floats, jumps or is lifted, and only shows on the platform
  (`--oc-pet-shade`). A laptop's shadow is plain CSS.
- The status text beside the own agent is only for screen readers, because the
  pet shows the same. A retry countdown and the button that moves work to the
  background stay visible (`hooks/usePetsShown.ts`).
- Each background command of the shown session and its subagents is a little
  laptop after the own agent (`BackgroundLaptops.tsx`), and `BackgroundShellsStrip`
  then lists only images and videos. Like the pets, laptops are gone while the
  composer is expanded, so the strip lists the commands meanwhile: a command
  always has one place with a Stop. A laptop shows how its command ended for
  2.6 s, longer while hovered, focused or open; a stopped one leaves at once. It
  then closes and falls off the edge, and the others hop over to fill the gap.
  Past three, or one in a narrow chat, two more are tucked behind the last one
  and a `+N` badge counts all that are folded. An end nobody saw is not
  replayed (`useLaptops.ts`). A command moved to the background takes the pet's
  laptop with it, so that one does not linger (`handedOver`).
- The laptop the own pet holds is the button that moves work to the background
  (`HeldLaptop.tsx`). Work without one, such as a subagent the turn waits for,
  keeps the circle above the composer. The throw starts when the command turns
  up in the background, not on the click, so the shortcut throws too and a
  failed move throws nothing. Tossed or kicked at random; a pet without feet
  always tosses (`hooks/useLaptopThrow.ts`).
- A thrown laptop is drawn apart from the pet, in the row (`player/laptopRow.ts`),
  so it can land on any place while the others stand still. The pet's stage says
  when it lets go. Pet and row must change in that same frame (`flushSync`), or
  the laptop blinks in the air. A pet that has not let go after 2.5 s gives the
  laptop up, and with reduced motion it simply appears in the row.
- A laptop's screen moves one line per shared clock second, not in a loop,
  because a dev server can run for days in an idle chat.
- The main agent's look is one setting for all chats (`mainPetKind`,
  `mainPetCoat`), and the picker offers every kind of every set.
- Subagents draw their kinds from one set (`petSet`): animals, plants,
  elementals, or mixed for all 20. `assignLooks` picks at random, but from the
  session id, so a look survives reloads and chat switches. In creation order
  each agent takes a kind nobody has yet; once all are taken they repeat in
  another coat. Never the main agent's kind, so a new pick or another set can
  change the looks of the team.
- The own agent dozes while it waits to retry. A failure stays until the
  session works again.
- An open subagent also raises its hand for a request from its own helpers,
  because they have no pet. The main agent does not: its subagents raise
  their own hands.
- The team is the direct children of the root session, also while a subagent's
  own session is open; that subagent then leaves the row and the finished
  list, because it stands at the start. Deeper subagents show as little ones
  beside their parent, one for one and two for more, and by name in its bubble.
  The main agent never has any, because its subagents have pets. In their own chat they,
  and workflow agents, get a look outside the team's order, which can match a
  team member's.
- An agent that has ended is either on stage or in the finished list
  (`FinishedAgents.tsx`), never both. The list belongs to the pet looking
  over the platform's back edge: the latest agent that succeeded, or simply the
  latest one when none did, lying down if it failed. It stays on the composer
  also when the others stand left of the chat. Its popup's offset subtracts
  the part sunk below the edge, because the anchor is the whole drawing's box.
- How an agent ended comes from the session record's `outcome`, which survives
  a reload. The parent's messages do not say it reliably: they can be unloaded,
  and a cancelled agent is reported as an error. A resting swarm member is
  listed as idle, because its lead can still wake it.
- An agent folded into the `+N` count has no drawing to say goodbye, so it
  goes to the list as soon as it is done.
- An agent that was already done, failed or resting when the row first saw it
  goes straight to that list, so an old swarm nobody retired leaves no
  sleeping pets.
  One seen working stays through its ending: done for 3 s, unless hovered or
  open, failed until its bubble was opened or the next message is sent.
- Who is on stage is kept in `ComposerSlot`, because the row unmounts while
  the composer is expanded or a session loads. A failure also remembers the
  prompt it happened under, so one sent in the meantime still clears it. An
  unknown last prompt is not a new one: sync unloads the lead's messages after
  a while off screen.
- The bubble's request does not take the permission shortcuts. The dock shows
  them, and they must answer the request the dock shows.
- A report is drawn with its formatting and its UI blocks, and scrolls
  (`PetReport.tsx`). The buttons of a block stay disabled, because the answer
  belongs to the agent's own chat.
- Older agents choose their kind and coat first, so a new agent never changes
  an existing look.
- A call shows its prop at once and keeps it for 3 s (`planActivity`). Reads
  and searches end within milliseconds; waiting for a call to last would hide
  them, and following it exactly would flicker. The laptop also stays 2.5 s
  after its call ends, also while a call without a prop runs, because an edit
  and a command often follow each other.
- A coat never takes a state colour: a green frog could not turn green. State
  shows through pose, face, an amber light when it needs the user and confetti
  when it is done, and as text in the label.
- A failed swarm read shows a warning mark and keeps the last known members.
  It never looks like "no swarm". Until a run's first answer, an agent that
  looks done stays hidden: it may be a resting member. A server without the
  route answers with a web page, which means no swarm support, not a failure.
- The own agent, its laptops, the status text and the team share one line, in
  that order. The text starts after the laptops (`--oc-own-pets-width`).
  Where the chat is too narrow for it, `data-pets-tight` lifts it above the
  row (`styles/design-system.css`), because over the row it would hide pets.
- The scroll-to-bottom and move-to-background circles are centred in the column
  as one group (`components/CentredChatButtons.tsx`), whichever of the two
  shows. They never move for pets: where the two meet, the circles stand in
  front and take the click.
- A read-only box drops its top padding where pets stand, or they would
  float above it. The override is a utility on the box, because its padding
  utility outranks the `components` layer.
- Left of the chat the bubble's Positioner is `sticky`. Base UI's shift
  limiter grows with `collisionPadding`, so without it the padding that keeps
  the bubble above the composer has no effect.

## Drawings

A pet is a 3D model (`model/`), but the chat only ever plays pictures of it.
`player/pets.worker.ts` draws each clip once into a sheet of frames, off the
page, and keeps it in IndexedDB. Drawing one can take seconds, so nothing on
the page may import the model's scenes or `three`; `model/clips.ts` holds what
both sides need. Raise `RAISE_WHEN_THE_MODEL_CHANGES` in `player/savedSheets.ts`
with every change to how a pet looks or moves, or people keep the old pictures.

`player/stage.ts` plays one pet. `clipPlan.ts` says which clip shows a state
and which leads there: between front and work the pet really turns, and going
back plays the same turn backwards. Two kinds of work fade into each other.
The old pose stays until the next one has a picture, and a turn that is not
drawn within 0.7 s is skipped with a short fade, so a slow machine is late but
never empty. While a pet works, both its endings are drawn ahead at low priority
and saved without staying in memory (`prepareClip`); otherwise a first cheer
would stand still until it is drawn. The same goes for the throws of an own pet
that holds a laptop, and for the laptop's flights and falls while the row of
laptops is on the page (`usePreparedLaptops`). Where they cannot be saved, the page keeps
them. Pictures are drawn for the screen's pixel density and again when
that changes. The bubble, the z's and the light are DOM around the canvas
(`overlays.ts`), and confetti is painted live (`confetti.ts`), because all four
take theme colours or reach past the frame. They sit in a shadow root, so their
class names stay out of the page.

A prop stays out for 2.5 seconds after its call ends, so a short think between
calls does not put it away. The main agent's pet is one stage across chat
switches: it moves to the new chat's state, and a chat whose agent already
failed shows it lying down without the fall. A subagent that starts while its
team is on screen drops in; one that was already there just stands. With
reduced motion every state is one readable picture.

A resting pet on the composer is one still picture that blinks every few
seconds (`blinks` in `player/stage.ts`). The `blink` clip starts and ends on that
picture, so the page is redrawn for a quarter of a second and then left alone.
Pets in the picker and the finished list do not blink; that would draw a clip
for every kind. The loops of a working pet hold their own blink (`lidsAt` in
`model/face.ts`).

A new kind needs an entry in `PET_SETS`, three coats, a body, a failed ending,
a hat fit, a name in every locale and a place in the server's list
(`settings-chat-enums.ts`). Only the server's list fails no check when it
misses a kind: it then drops the pick without a word. A saved main pet whose
kind was removed becomes the default when settings load (`mergeWithForkFields`
in `stores/ui/forkFields.ts`).

A swarm's verifier wears a hat (`model/hat.ts`), fitted to each kind. A pet
that sleeps or failed goes gray, but its hat keeps its color.

A post between swarm agents flies as a paper plane, also to and from the lead,
which is the main agent's pet (`swarmMail.ts`, `hooks/usePetMail.ts`). Only
posts that arrive while the chat is polling fly, so opening a chat replays
nothing. Mail plays one at a time and a burst keeps the newest two. Each is
checked again at take-off, because it may have waited for seconds. There is no
flight to or from a pet behind the `+N` count, one that needs the user or the
subagent whose chat is open, which has left the row, or with reduced motion. A
waiting member sits facing the pet it waits for and hops up when its wait
ends.

On the composer a swarm's pets carry their member names, and the main agent
is named as the lead (`PetName.tsx`). Other agents have only long titles, so
they show none there.

A member that posted `blocked` waves a stop sign until the lead answers. It has
no light, because it does not need the user. A member that reported done rests
as idle while others still work. Once every member is done or retired and none
is working, they all count as done. The row then waits until every prop is put
away (`PROPS_AWAY_MS`), so they cheer and leave together, and the lead raises
its hand with them. A hovered or open pet stays longer, but the lead goes back
to its own work after `CHEER_MS`.

Both flags come from the swarm plugin's file; an older plugin sends neither,
so its members rest as idle until they are retired.

A pet repaints only when its clip reaches the next picture, about 20 times a
second. Endless CSS loops do not run on their own: `player/loopClock.ts`
pauses them and advances them together 60 times a second. Left alone they
repaint at the display's full rate, which doubled their cost on a 120 Hz
screen. A `still` pet is one picture and stays off both clocks. The finished list's lines always are, and its
peeking pet and a resting or failed own agent are unless hovered or open, so
an idle chat repaints nothing between two blinks.
