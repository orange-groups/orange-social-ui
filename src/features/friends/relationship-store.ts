import { createContext, useContext, useSyncExternalStore } from 'react'

let revision = 0
let changeRevision = 0
let followRevision = 0
let remoteFollowRevision = 0
export const RelationshipRefresh = createContext<'all' | 'changes'>('all')
const listeners = new Set<() => void>()
let channel: BroadcastChannel | undefined
let stopListening: (() => void) | undefined

function refresh() {
  revision += 1
  listeners.forEach(listener => listener())
}

function changed() {
  changeRevision += 1
  refresh()
}

/** Re-read authoritative relationships, counts and content permissions after a mutation. */
export function invalidateRelationships() {
  changed()
  channel?.postMessage('changed')
}

/** The initiating list updates its own rows; a cached timeline also needs the change. */
export function announceFollowChange() {
  followRevision += 1
  listeners.forEach(listener => listener())
  channel?.postMessage('following')
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!stopListening) {
    function onVisible() {
      if (document.visibilityState === 'visible') refresh()
    }
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('orange-friend-relationships')
      channel.onmessage = event => {
        if (event?.data === 'following') {
          followRevision += 1
          remoteFollowRevision += 1
          refresh()
        } else changed()
      }
    }
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)
    // Changes on another device have no friend-specific realtime event yet.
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

export function useRelationshipRevision(scope?: 'following' | 'remote-following' | 'changes') {
  const mode = useContext(RelationshipRefresh)
  return useSyncExternalStore(subscribe, () => {
    if (scope === 'following') return followRevision
    if (scope === 'remote-following') return remoteFollowRevision
    return (scope ?? mode) === 'changes' ? changeRevision : revision
  })
}
