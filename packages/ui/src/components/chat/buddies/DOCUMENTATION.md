# Agent buddies

## Ownership

Small animals above the composer, one per agent of the shown session's team.
Each shows what its agent is doing; clicking one opens a bubble with the
details and any permission request or form. This folder owns the row, the
bubble and the drawings. Session records, status and requests come from sync,
rows from `work-status/useSubagentRows`, swarm membership from
`GET /api/swarm-team/:sessionId`.

Not shown on phones, in VS Code, in mini chats or in pinned columns.

## Invariants

- The team is the direct children of the root session, also while a subagent's
  own session is open. Deeper subagents show as two little ones beside their
  parent and by name in its bubble.
- An agent that had already ended when the row first saw it never appears.
  One seen working stays through its ending: done for 3 s, unless hovered or
  open, failed until its bubble was opened or the next message is sent.
- Animal and coat follow the order the team's agents were created in, so a
  reload, a session switch or a new agent never changes an existing look.
- A call shows its prop at once and keeps it for 3 s (`planActivity`). Reads
  and searches end within milliseconds; waiting for a call to last would hide
  them, and following it exactly would flicker.
- A coat never takes a state colour: a green frog could not turn green. State
  shows through pose, face, flag and light, and as text in the label.
- A failed swarm read shows a warning mark and keeps the last known members.
  It never looks like "no swarm".
- Pills at the start edge and buddies at the end edge share one line. Where
  the chat is too narrow for both, `data-buddies-tight` lifts the pills above
  the row (`styles/design-system.css`).
- Left of the chat the bubble's Positioner is `sticky`. Base UI's shift
  limiter grows with `collisionPadding`, so without it the padding that keeps
  the bubble above the composer has no effect.

## Drawings

`drawing/` is plain DOM in a shadow root, so its many keyframes and class
names stay out of the page. `stage.ts` moves one buddy between three poses:
front, working (`workPose.ts`) and failed (`failedPose.ts`, simulated rather
than keyframed). A prop is always put away before the next pose starts. With
reduced motion every state is a readable still.
