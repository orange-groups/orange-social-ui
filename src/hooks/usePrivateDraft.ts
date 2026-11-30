import { useRef, useSyncExternalStore } from 'react'
import { getSession, subscribeSession } from '../features/auth/session.store'

let owner = getSession().user?.id
const drafts = new Map<string, unknown>()
const listeners = new Set<() => void>()
function emit() { listeners.forEach(listener => listener()) }
subscribeSession(() => { const next = getSession().user?.id; if (owner !== next) { owner = next; drafts.clear(); emit() } })
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
/** Memory-only drafts survive permission refresh, and are erased on account change/logout. */
export function usePrivateDraft<T>(key: string, initial: T): [T, (next: T) => void] {
  const fallback = useRef(initial)
  const account = getSession().user?.id
  const value = useSyncExternalStore(subscribe, () => drafts.has(key) ? drafts.get(key) as T : fallback.current)
  return [value, next => { if (account && account === owner && getSession().user?.id === account) { drafts.set(key, next); emit() } }]
}
