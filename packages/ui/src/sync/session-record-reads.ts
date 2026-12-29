import { useSyncExternalStore } from "react"

const reads = new Map<string, number>()
const listeners = new Set<() => void>()

const change = (sessionID: string, by: 1 | -1) => {
  const count = (reads.get(sessionID) ?? 0) + by
  if (count > 0) reads.set(sessionID, count)
  else reads.delete(sessionID)
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export async function trackSessionRecordRead(sessionID: string, read: () => Promise<void>): Promise<void> {
  change(sessionID, 1)
  try {
    await read()
  } finally {
    change(sessionID, -1)
  }
}

export function useSessionRecordReading(sessionID: string | null): boolean {
  return useSyncExternalStore(subscribe, () => sessionID !== null && reads.has(sessionID))
}
