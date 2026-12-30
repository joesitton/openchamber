import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { opencodeClient } from "./client"
import { configureRuntimeUrlResolver, getRuntimeUrlResolver, setRuntimeUrlResolver } from "../runtime-url"
import { readSessionContextReport } from "./session-context-report"

const previous = getRuntimeUrlResolver()
beforeEach(() => {
  configureRuntimeUrlResolver({ apiBaseUrl: "https://context.test" })
  opencodeClient.reconnectToRuntimeBaseUrl()
})
afterEach(() => {
  setRuntimeUrlResolver(previous)
  opencodeClient.reconnectToRuntimeBaseUrl()
})

const answerWith = async (response: () => Response) => {
  let url: URL | null = null
  const fetch = spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    url = new URL(input instanceof Request ? input.url : input.toString())
    return response()
  })
  try {
    const result = await readSessionContextReport("/repo", "ses_1").then(
      (report) => ({ report, error: null }),
      (error: Error) => ({ report: undefined, error }),
    )
    return { ...result, url: url! as URL }
  } finally {
    fetch.mockRestore()
  }
}

// Recorded from OpenCode 2.6.7, cut to two buckets and two steps.
const wire = {
  sessionID: "ses_1",
  throughSeq: 90,
  compacted: false,
  compactionCount: 0,
  estimatedTotal: 59_887,
  window: { measured: 59_475, limit: 200_000, compactionTrigger: 170_000, reserve: 30_000, lastOutput: 19, lastReasoning: 4, model: { id: "demo", providerID: "scratch", variant: "default" } },
  cache: { last: { input: 737, cacheRead: 58_738, cacheWrite: 0 }, session: { input: 59_475, cacheRead: 456_082, cacheWrite: 0 }, misses: 0 },
  media: { count: 0, bytes: 0 },
  prompt: { source: "live", system: [], tools: [] },
  buckets: [
    { id: "files", tokens: 25_021, count: 4, items: [{ id: "a", label: "src/Header.tsx", tokens: 14_429, chars: 51_828 }] },
    { id: "a_bucket_from_the_future", tokens: 10, count: 1, items: [] },
  ],
  steps: [
    { seq: 8, messageID: "msg_1", prompt: 14_374, input: 14_374, output: 23, reasoning: 24, cacheRead: 0, cacheWrite: 0, delta: 14_374, primary: "chat", label: "Turn 1" },
    { seq: 20, messageID: "msg_2", prompt: 59_475, input: 737, output: 19, reasoning: 4, cacheRead: 58_738, cacheWrite: 0, delta: 45_101, primary: "files", label: "src/Header.tsx" },
  ],
}

describe("session context report boundary", () => {
  test("projects OpenCode's report into the domain shape", async () => {
    const { report, url } = await answerWith(() => Response.json({ data: wire }))
    expect(url.pathname).toBe("/api/experimental/session/ses_1/context/usage")
    expect(report).toEqual({
      promptTokens: 59_475,
      replyTokens: 23,
      compactionTrigger: 170_000,
      modelKey: "scratch/demo",
      allRequests: true,
      categories: [
        { id: "files", tokens: 25_021, count: 4, items: [{ id: "a", label: "src/Header.tsx", tokens: 14_429 }] },
        { id: "unattributed", tokens: 10, count: 1, items: [] },
      ],
      requests: [
        { id: "msg_1", promptTokens: 14_374, addedTokens: 14_374, cacheReadTokens: 0, category: "chat" },
        { id: "msg_2", promptTokens: 59_475, addedTokens: 45_101, cacheReadTokens: 58_738, category: "files" },
      ],
    })
  })

  test("keeps the compaction point whatever the settings say, since a kept report outlives them", async () => {
    const config = spyOn(opencodeClient, "getConfig").mockResolvedValue({ compaction: { auto: false } })
    try {
      const { report } = await answerWith(() => Response.json({ data: wire }))
      expect(report?.compactionTrigger).toBe(170_000)
    } finally {
      config.mockRestore()
    }
  })

  test("knows when OpenCode left out the oldest requests", async () => {
    // 2.6.7 answers with the last 200 steps.
    const steps = Array.from({ length: 200 }, () => wire.steps[0])
    const { report } = await answerWith(() => Response.json({ data: { ...wire, steps } }))
    expect(report?.allRequests).toBe(false)
  })

  test("every failure throws instead of reading as an empty context", async () => {
    const failures = [
      // An OpenCode without the route. Recorded: 2.6.7 answers an unknown one with an empty body and no content type.
      () => new Response(null, { status: 404 }),
      () => Response.json({ _tag: "SessionNotFoundError", sessionID: "ses_1", message: "Session not found" }, { status: 404 }),
      () => new Response("boom", { status: 500 }),
    ]
    for (const response of failures) {
      const { error } = await answerWith(response)
      expect(error).toMatchObject({ operation: "session.contextUsage" })
    }
  })
})
