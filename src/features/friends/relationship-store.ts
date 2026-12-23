import { createContext, useContext, useSyncExternalStore } from 'react'

let revision = 0
let changeRevision = 0
let followRevision = 0
let remoteFollowRevision = 0
let blockRevision = 0
export const RelationshipRefresh = createContext<'all' | 'changes'>('all')
const listeners = new Set<() => void>()
let channel: BroadcastChannel | undefined
let stopListening: (() => void) | undefined

function refresh() {
  revision += 1
  listeners.forEach(listener => listener())
}

export function refreshRelationships() {
  changeRevision += 1
  refresh()
}

/** Re-read authoritative relationships, counts and content permissions after a mutation. */
export function invalidateRelationships() {
  refreshRelationships()
  channel?.postMessage('changed')
}

/** A block can revoke friendship, follow access and conversation history together. */
export function refreshBlockAccess() {
  blockRevision += 1
  followRevision += 1
  remoteFollowRevision += 1
  refreshRelationships()
}

export function announceBlockChange() {
  refreshBlockAccess()
  channel?.postMessage('blocks')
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
        if (event?.data === 'blocks') refreshBlockAccess()
        else if (event?.data === 'following') {
          followRevision += 1
          remoteFollowRevision += 1
          refresh()
        } else refreshRelationships()
      }
    }
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)
    // Fallback for missed changes and actions without a realtime event.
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

export function useRelationshipRevision(scope?: 'following' | 'remote-following' | 'changes' | 'blocks') {
  const mode = useContext(RelationshipRefresh)
  return useSyncExternalStore(subscribe, () => {
    if (scope === 'following') return followRevision
    if (scope === 'remote-following') return remoteFollowRevision
    if (scope === 'blocks') return blockRevision
    return (scope ?? mode) === 'changes' ? changeRevision : revision
  })
}
