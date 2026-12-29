# Swarm team

## Ownership

Answers which swarm team a session belongs to, for the agent buddies in the
chat (`packages/ui/src/components/chat/buddies`). The swarm plugin owns the
files; this module only reads them. `GET /api/swarm-team/:sessionId` returns
`{ team }`, found from the coordinator's session or any member's, or
`{ team: null }` for a session in no run. A team carries its latest 20 posts as
number, sender and recipients. The text of a post never leaves the server.

## Invariants

- The folder is resolved as the plugin resolves it: `SWARM_BOARD_DIR`, else
  `~/.local/share/opencode/swarm-board`. The plugin ignores `XDG_DATA_HOME`, so
  OpenCode's own data folder helper would look in the wrong place.
- A missing folder means no swarm has run. Any other failure, or a file this
  version cannot read that names the session, answers 500. A read failure never
  looks like "no team".
- An unreadable file that does not name the session does not affect it.
- A file is parsed again only when its size or modification time changed. The
  plugin renames finished files into place, so a read never sees half of one.
- A session in several runs belongs to the most recently updated one.
