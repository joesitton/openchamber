# Magic Context

## Ownership

Tells the Context panel and Work Status where the Magic Context plugin trims a
chat, and the panel what it trimmed
(`packages/ui/src/components/layout/ContextTrims.tsx`). The plugin owns
its database and settings; this module only reads them. The database is opened
read-only for one request at a time.

- `GET /api/magic-context/:sessionId?directory=` returns `{ context }` with the
  trim limit in tokens and every trim, oldest first. `context` is `null` when the
  plugin was never used, is switched off, does not know the chat or is not active
  in OpenCode.
- `GET /api/magic-context/:sessionId/messages?start=&end=` returns the original
  messages in that range, each cut to 600 characters. The numbers are the
  plugin's own message numbers. It skips messages without text, and refuses more
  than 200 numbers at once: the first trim of a long chat can cover over 1,000.

## Invariants

- The schema is the plugin's internal one (seen in 0.49.182), not a contract. A
  database or a setting this version cannot read answers 500, so it never looks
  like an absent plugin.
- The database outlives the plugin, so the runtime asks OpenCode's plugin list
  for an active `opencode-magic-context` in the chat's folder (`plugin.ts`). It
  asks only for a chat the plugin knows. A list it cannot read answers 500.
- A trim is an `execute` pass that cleared something. A `defer` pass repeats
  earlier trims after a restart and would show up as a second one. The trim's
  message is the reply whose request was the first smaller one, the same ID as in
  OpenCode's context usage steps.
- The plugin stores no link from a trim to its summaries. It writes summaries
  between trims and uses them from the next trim on, so a trim owns the summaries
  written after the trim before it.
- The limit follows the plugin's rules: tokens before percentage, the most
  specific model name before `default`, 65% without a setting and never above 90%
  of the window the plugin recorded for the chat. A project may set its own
  limit under rules this module does not repeat, so the limit is then `null`.
- The folders are the plugin's: `cortexkit/magic-context` below `XDG_DATA_HOME`
  and `cortexkit/magic-context.jsonc` below `XDG_CONFIG_HOME`.
