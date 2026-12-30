const listeners = new Set<(sessionId: string) => void>()

export const announceMessageSent = (sessionId: string): void => {
  for (const listener of [...listeners]) {
    try {
      listener(sessionId)
    } catch (error) {
      console.error('[message-sent] a listener failed', error)
    }
  }
}

export const onMessageSent = (listener: (sessionId: string) => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
