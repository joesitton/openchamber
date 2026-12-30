# Agent pets

## Ownership

Small characters above the composer, one per agent of the shown session's team.
Each shows what its agent is doing; clicking one opens a bubble with the
details and any permission request or form. This folder owns the row, the
bubble and the drawings. Session records, status and requests come from sync,
rows from `work-status/useSubagentRows`, swarm membership from
`GET /api/swarm-team/:sessionId`.

Not shown on phones, in VS Code, in mini chats, in pinned columns or while the
`petsEnabled` setting is off. Phones, VS Code and an app with pets off keep the
Subagents section of Work Status instead; where pets show, that section is gone
(`work-status/useUnavailableWorkStatusSections.ts`). With pets off the status
text and the strip of background commands are back too. Change
`hooks/usePetsShown.ts` and that section filter together.

## Invariants

- The shown chat's own agent stands at the composer's start
  (`OwnPets.tsx`) and rests there while idle. In a subagent's chat the main agent stands small before it. Clicking
  the main agent opens the picker in its own chat and goes back to that chat
  from a subagent's. The subagent whose chat is open is not clickable: a bubble
  would repeat the chat.
- The main agent can be dragged and thrown with a mouse (`throwable.ts`,
  `throwing.ts`), also in a subagent's chat. It always lands on the composer's
  edge: standing in the chat it would cover messages. Close to its own place it
  snaps back, and where something else stands it moves to the nearest free spot
  or home. The scroll-to-bottom button keeps its spot reserved also while it is
  hidden, so the pet never covers it. It goes home when it needs the user. Its spot is kept in
  `ComposerSlot` until a reload. Movement under 5 px is still a click.
- The status text beside the own agent is only for screen readers, because the
  pet shows the same. A retry countdown and the button that moves work to the
  background stay visible (`hooks/usePetsShown.ts`).
- Each background command of the shown session and its subagents is a little
  laptop after the own agent (`BackgroundLaptops.tsx`), and `BackgroundShellsStrip`
  then lists only images and videos. Like the pets, laptops are gone while the
  composer is expanded, so the strip lists the commands meanwhile: a command
  always has one place with a Stop. A laptop shows how its command ended for
  2.6 s, longer while hovered, focused or open; a stopped one just leaves. Past
  three, or one in a narrow chat, they fold into a count. An end nobody saw is
  not replayed, and a laptop hops in once: one that was folded away has lost its
  hop (`useLaptops.ts`). A command moved to the background takes the pet's
  laptop with it, so that one does not linger (`handedOver`).
- A laptop's screen moves one line per shared clock second, not in a loop,
  because a dev server can run for days in an idle chat.
- The main agent's look is one setting for all chats (`mainPetKind`,
  `mainPetCoat`), and the picker offers every kind of every set.
- Subagents draw their kinds from one set (`petSet`): animals, plants,
  elementals, or mixed for all 23. `assignLooks` picks at random, but from the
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
  over the composer's edge: the latest agent that succeeded, or simply the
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
- A report shows as a four-line plain preview. One that holds a UI block is
  drawn in full instead, in a wider bubble that scrolls (`PetReport.tsx`):
  flattened, a block is only its source. Its buttons stay disabled, because
  the answer belongs to the agent's own chat.
- Older agents choose their kind and coat first, so a new agent never changes
  an existing look.
- A call shows its prop at once and keeps it for 3 s (`planActivity`). Reads
  and searches end within milliseconds; waiting for a call to last would hide
  them, and following it exactly would flicker. The laptop also stays 2.5 s
  after its call ends, also while a call without a prop runs, because an edit
  and a command often follow each other.
- A coat never takes a state colour: a green frog could not turn green. State
  shows through pose, face and light (amber needs the user, green is done), and
  as text in the label.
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

`drawing/` is plain DOM in a shadow root, so its many keyframes and class
names stay out of the page. `stage.ts` moves one pet between three poses:
front, working (`workPose.ts`) and failed (`failedPose.ts`, simulated rather
than keyframed). A prop is put away before the next pose starts, except the
laptop and the paper: between editing and a command only the laptop's screen
changes, and between reading and searching the paper stays in hand while the
page turns and the magnifying glass comes or goes. A prop also stays out for
2.5 seconds after its call ends, so a short think between calls does not put it
away. A thinking pet rests a hand beside its eye under a small bubble over
its head. The front arm poses come from `rig.ts`: each body gives its shoulder
(`shoulder`, `raise`), the rig reads its eyes and cheeks, and it places the
raised, hanging and thinking arms and the stop sign from those. Arms are drawn
behind the body, so only a hand can rest on a face, and the thinking hand never
covers an eye: where the eye sits too far out, the hand rests on the cheek
under it. A thumb stays on the body side, hand up or hand down, and points up
when the hand rests on the face. The stop sign sits in a closed fist with the
pole behind it. A body can swap its hands for `fins` (hammerhead, penguin),
which stay at its sides while it thinks, or for loose `balls` without arms (the
cloud). A tail that could cover a hand goes in the body's `tail`, drawn behind
the arms. Arms take the coat one step darker (`--arm`), or lighter on a dark
coat, so they stand out from the body. The working poses draw both arms behind
the body too, from their own shoulder sets in `workPose.ts`: usual and low
(pots). The
main agent's pet is one drawing across chat switches: it moves to the new
chat's state, and a chat whose agent already failed shows it lying down
without the fall. Each
pose is its own drawing, so the stage hands the hover lift to the next one and
eases the moving parts over from where they were; without that a lifted pet
drops to the ground at every change. With reduced motion every state is a
readable still.

The original eight are drawn in `bodies.ts`, the later ones in `animals.ts`,
`plants.ts` and `elementals.ts`, each with its failed drawing in the matching
`failed*.ts`. A new kind needs an entry in `PET_SETS`, three coats, a body, a
failed drawing, a hat fit, a name in every locale and a place in the server's
list (`settings-chat-enums.ts`). Only the server's list fails no check when it
misses a kind: it then drops the pick without a word. A drawing may use the ids its body defines, because every pet has its
own shadow root. Pots hold their props from a lower shoulder (`lowShoulders`),
because their face sits where other bodies have arms.

A failed animal with feet topples as a jointed doll (`DOLLS`); the hammerhead
floats belly-up. Plants and elementals end in their own way (`ENDINGS`). An
elemental that is not alive falls asleep: only what was alive gets crossed eyes
and a tongue. The ghost keeps its crossed eyes.

A swarm's verifier wears a hat (`hat.ts`), fitted to each kind. The head above
the brim is clipped away, and ears, leaves and flames are drawn again beside or
above the crown. The frog's and the alligator's hats sit behind their heads,
because their eyes are where a brim would go. When the verifier fails, the hat falls off beside it.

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

Endless loops do not run on their own: `loopClock.ts` pauses them and advances
them together 60 times a second. Left alone they repaint at the display's full
rate, which doubled their cost on a 120 Hz screen. A `still` drawing has no
loops and stays off the clock. The finished list's lines always are, and its
peeking pet and a resting or failed own agent are unless hovered or open, so
an idle chat repaints nothing.
