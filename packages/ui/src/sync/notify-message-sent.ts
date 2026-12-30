import { runtimeFetch } from "@/lib/runtime-fetch"
import { announceMessageSent } from "./message-sent"

export const notifyMessageSent = (sessionId: string): void => {
  announceMessageSent(sessionId)
  runtimeFetch(`/api/sessions/${sessionId}/message-sent`, { method: "POST" }).catch(() => undefined)
}
