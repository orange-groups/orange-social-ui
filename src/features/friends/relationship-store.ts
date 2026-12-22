import { useSyncExternalStore } from 'react'

let revision = 0
const listeners = new Set<() => void>()
let channel: BroadcastChannel | undefined
let stopListening: (() => void) | undefined

export function refreshRelationships() {
  revision += 1
  listeners.forEach(listener => listener())
}

/** Re-read authoritative relationships, counts and content permissions after a mutation. */
export function invalidateRelationships() {
  refreshRelationships()
  channel?.postMessage('changed')
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!stopListening) {
    function onVisible() {
      if (document.visibilityState === 'visible') refreshRelationships()
    }
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('orange-friend-relationships')
      channel.onmessage = refreshRelationships
    }
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)
    // Reconcile missed updates after a network interruption.
    const timer = window.setInterval(onVisible, 45_000)
    stopListening = () => {
      window.removeEventListener('focus', onVisible)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(timer)
      channel?.close()
      channel = undefined
      stopListening = undefined
    }
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size) stopListening?.()
  }
}

export function useRelationshipRevision() {
  return useSyncExternalStore(subscribe, () => revision)
}
