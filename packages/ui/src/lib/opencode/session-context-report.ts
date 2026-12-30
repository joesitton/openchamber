import type { SessionContextUsageBucketID, SessionContextUsageInfo } from "@opencode/client"
import { normalizeOpencodeError, opencodeClient } from "./client"

const WIRE_CATEGORIES = {
  codemode: true,
  files: true,
  shell: true,
  agents: true,
  media: true,
  compaction: true,
  notices: true,
  skills: true,
  agents_global: true,
  agents_local: true,
  mcp: true,
  cm_catalog: true,
  baseline: true,
  reasoning: true,
  chat: true,
} satisfies Record<SessionContextUsageBucketID, true>

export type ContextCategoryId = SessionContextUsageBucketID | "reply" | "unattributed"

export interface ContextItem {
  id: string
  label: string
  tokens: number
  messageID?: string
  callID?: string
  toolName?: string
  isWholeMessage?: boolean
}

export interface ContextCategory {
  id: ContextCategoryId
  tokens: number
  count: number
  items: ContextItem[]
}

export interface ContextRequest {
  id: string
  promptTokens: number
  addedTokens: number
  cacheReadTokens: number
  category: ContextCategoryId
}

export interface SessionContextReport {
  promptTokens: number
  replyTokens: number
  compactionTrigger: number | null
  modelKey: string | null
  categories: ContextCategory[]
  requests: ContextRequest[]
  allRequests: boolean
}

const MAX_WIRE_STEPS = 200
const MAX_WIRE_ITEMS = 50

const toCategoryId = (id: SessionContextUsageBucketID | undefined): ContextCategoryId =>
  id !== undefined && Object.hasOwn(WIRE_CATEGORIES, id) ? id : "unattributed"

const toReport = (info: SessionContextUsageInfo): SessionContextReport => ({
  promptTokens: info.window.measured,
  replyTokens: info.window.lastOutput + info.window.lastReasoning,
  compactionTrigger: info.window.compactionTrigger ?? null,
  modelKey: info.window.model ? `${info.window.model.providerID}/${info.window.model.id}` : null,
  allRequests: info.steps.length < MAX_WIRE_STEPS,
  categories: info.buckets.map((bucket) => ({
    id: toCategoryId(bucket.id),
    tokens: bucket.tokens,
    count: bucket.count,
    items: bucket.items.map(({ id, label, tokens, ref }) => ({
      id, label, tokens, messageID: ref?.messageID, callID: ref?.partID, toolName: ref?.toolName, isWholeMessage: ref && ref.kind === "message",
    })),
  })),
  requests: info.steps.map((step) => ({
    id: step.messageID,
    promptTokens: step.prompt,
    addedTokens: step.delta,
    cacheReadTokens: step.cacheRead,
    category: toCategoryId(step.primary),
  })),
})

export async function readSessionContextReport(directory: string, sessionID: string): Promise<SessionContextReport> {
  try {
    const info = await opencodeClient.getScopedSdkClient(directory).experimental.session.contextUsage({ sessionID, topItems: MAX_WIRE_ITEMS })
    return toReport(info)
  } catch (error) {
    throw normalizeOpencodeError("session.contextUsage", error)
  }
}
