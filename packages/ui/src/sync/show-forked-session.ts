import { useUIStore } from "@/stores/useUIStore"
import { useSessionUIStore } from "./session-ui-store"

export const showForkedSession = (sessionId: string, directory: string | null | undefined): true => {
  useUIStore.getState().setHomeOpen(false)
  useSessionUIStore.getState().setCurrentSession(sessionId, directory)
  return true
}
