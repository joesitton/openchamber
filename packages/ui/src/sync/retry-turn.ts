import { opencodeClient } from "@/lib/opencode/client"
import { ascendingId } from "@/lib/opencode/ids"
import { captureRuntimeInstance, getRuntimeKey } from "@/lib/runtime-switch"
import { applyFormSelection, resolveBlockingRequestTarget, waitForConnectionOrThrow } from "./session-actions"

const RETRY_NOTE = "The last attempt at the user's latest message stopped with an error, and the user asked to try again. Continue from where that attempt stopped."

export async function retryFailedTurn(sessionId: string, sessionDirectory: string): Promise<void> {
  const isCurrentRuntime = captureRuntimeInstance()
  const runtimeKey = getRuntimeKey()
  await waitForConnectionOrThrow()
  const { record, directory } = await resolveBlockingRequestTarget(sessionId, sessionDirectory)
  const settleSelection = await applyFormSelection(record, sessionId, directory, runtimeKey)
  if (!isCurrentRuntime()) throw new Error("The retry was cancelled because the runtime changed.")
  await opencodeClient.resumeWithSyntheticInput({
    runtimeKey,
    id: ascendingId("msg"),
    sessionId,
    directory,
    text: RETRY_NOTE,
    metadata: { source: "retry" },
  })
  if (isCurrentRuntime()) settleSelection()
}
