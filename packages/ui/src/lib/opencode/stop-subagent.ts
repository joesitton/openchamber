import { ClientError, type OpenCodeClient } from "@opencode/client"
import { captureRuntimeInstance } from "@/lib/runtime-switch"
import { isOpencodeNotFound, normalizeOpencodeError } from "./client"
import { subagentCancellationNote } from "./subagent-run"

export type SubagentToStop = { sessionID: string; childSessionID: string; description: string | undefined }

const isMissingRoute = (cause: unknown): boolean => cause instanceof ClientError && cause.reason === "UnsupportedContentType"

const unlessNotFound = (operation: string) => (cause: unknown): null => {
  const error = normalizeOpencodeError(operation, cause)
  if (isOpencodeNotFound(error) || isMissingRoute(cause)) return null
  throw error
}

export async function stopSubagentRun(client: OpenCodeClient, { sessionID, childSessionID, description }: SubagentToStop, interrupt: () => Promise<boolean>): Promise<void> {
  const ownsRuntime = captureRuntimeInstance()
  const ensureRuntime = () => { if (!ownsRuntime()) throw new Error("The subagent was not stopped because the runtime changed.") }
  const jobs = client.experimental.job
  const running = await jobs.list({ status: "running" }).catch(unlessNotFound("job.list"))
  ensureRuntime()
  const { text, description: summary, metadata } = subagentCancellationNote({ childSessionID, description })
  await client.session.synthetic({ sessionID, text, description: summary, metadata, resume: false })
    .catch((error) => { throw normalizeOpencodeError("session.synthetic", error) })
  ensureRuntime()
  if (running?.some((job) => job.id === childSessionID)) {
    const isCancelled = await jobs.cancel({ id: childSessionID }).then(() => true, unlessNotFound("job.cancel"))
    if (isCancelled) return
    ensureRuntime()
  }
  if (!await interrupt()) throw new Error("Nothing was running to stop.")
}
