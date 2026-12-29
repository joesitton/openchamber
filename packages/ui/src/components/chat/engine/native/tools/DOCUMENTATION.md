# Native tool rows

## Ownership

Static tool rows and expandable headers own their DOM and row-level actions.
The React controllers continue to own live shell and subagent state. The
expanded body uses the same React component as the React transcript.

## Invariants

- Streaming updates retain the row, header, and text nodes. Labels, paths,
  diff counts and attributes are written only when their values change.
- Child reconciliation owns only the native children. React portals keep
  ownership of the children they mount.
- A live duration subscribes to the shared clock only while it displays time
  that changes, and a tick updates only its text node.
- A running tool's title uses the shared shimmer mask while the animated
  indicators setting is on. `busyTitle` owns the slot, so static and
  expandable rows share it, and the slot is released when the row stops
  running or errors, when the row is disposed, and while the transcript is
  suspended (`toolRows.clockPaused`). A call whose permission is pending keeps
  its title still (`toolRows.callsAwaitingPermission`); a row that groups calls
  shimmers while any of them runs without waiting.
- The message expansion cache lives outside either renderer. A row announces
  `openchamber:row-expand` before changing its expanded state.
- An expanded body restored from cache mounts immediately. A newly opened body
  joins the same deferred queue as the React rows; closing or disposing the
  row cancels the pending mount.
- A row with `openEdits` opens a finished edit, write or patch by itself, with
  no `openchamber:row-expand`, because the reader did nothing. Its body shows
  the first 20 changed or context lines (`message/parts/cappedEdit.ts`) and a
  control for the rest. An edit the reader opens, also while it still runs or
  after closing it, goes in the expansion cache and shows whole. What they
  closed, or showed whole with the control, is kept in
  `message/openEditChoices.ts`, so turning the setting off closes only what it
  opened.

## Decisions

### Why an edit that opens by itself draws few lines

Laying out the lines costs more than highlighting them: one 1,800-line edit
opened whole froze the chat for 250 to 300 ms. The patch is cut before it is
parsed, so its number of lines no longer matters. An edit opened by hand shows
whole.

The limit counts lines, not characters. The diff library cuts each drawn line
at 1,000 characters, and a patch over 256 KB is plain text in a scroll box. One
300 KB line, as in minified code, opened with no task over about 50 ms, so a
character limit would add a rule without a gain.

### Why grouped Read buttons are keyed by file path

A group can lose one of its reads while the other files remain visible.
Retaining the button for each surviving path matches the React row and keeps
focus on the same file. Reusing buttons by position can move focus to another
file or drop it entirely.

### Why some collapsed rows have an island

A background command or a subagent can change its label or stop action while
the row is collapsed. The same React controllers publish those values to the
native header, so both transcripts follow the same live state. The body and
its output remain unmounted until expansion.

### Why scripts keep their summary when a named tool has its own view

The first nested call is only a partial list while the script runs. Use its
action in the script summary throughout execution and after completion. Once
the script settles with one named call, its expanded body can give that call's
result its own view without changing the header.

### Why a shimmering tool title keeps its dimmed opacity

A running title is already dimmed with `opacity-70`, and that dimming does not
depend on the setting. The sweep rides on top of it, so it reads fainter than
the status label's, and a turn that runs several tools at once stays quieter
than its one status line. Removing the dimming would also change how a running
title looks with the setting off.

### Why tool buttons use the list tooltip

Image open, quick open, patch file, subtask and stop buttons supply their
labels through `data-row-tooltip`. They use the list tooltip's default top
side and mount no button or tooltip islands. The tool environment shares the
React subtask routing so a native button still opens in the correct column,
session or context panel.
The expanded diff body owns its controls and their actions. When it portals
file and diff buttons into the native header, those buttons use the list
tooltip as well.
