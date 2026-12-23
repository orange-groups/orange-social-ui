import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useAccountRequest } from '../../hooks/useAccountRequest'
import { getSession, subscribeSession } from '../auth/session.store'
import { useRelationshipRevision } from '../friends'
import { getSaved, setSaved } from './saved.api'

let owner = getSession().user?.id
const cache = new Map<string, { saved: boolean; checkedAt: number; relationship: number }>()
const versions = new Map<string, number>()
let revision = 0
const listeners = new Set<() => void>()
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
function emit() { listeners.forEach(listener => listener()) }
subscribeSession(() => { const next = getSession().user?.id; if (next !== owner) { owner = next; cache.clear(); versions.clear(); revision++; emit() } })
export function useSavedRevision() { return useSyncExternalStore(subscribe, () => revision) }

export function useSavedPost({ postId, initialSaved }: { postId: string; initialSaved?: boolean }) {
  const relationship = useRelationshipRevision()
  const saved = useSyncExternalStore(subscribe, () => cache.get(postId)?.saved ?? initialSaved)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [attempt, setAttempt] = useState(0)
  const pending = useRef(false)
  const begin = useAccountRequest()
  useEffect(() => {
    const cached = cache.get(postId)
    if (!attempt && cached?.relationship === relationship && Date.now() - cached.checkedAt < 45_000) return
    const controller = new AbortController(), userId = getSession().user?.id, version = versions.get(postId)
    void getSaved(postId, controller.signal).then(value => {
      if (!controller.signal.aborted && userId === owner && version === versions.get(postId)) {
        cache.set(postId, { saved: value.saved, checkedAt: Date.now(), relationship })
        emit()
      }
    }, () => { if (!controller.signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [postId, relationship, attempt])
  async function toggle() {
    if (pending.current || saved === undefined) return
    const request = begin()
    pending.current = true; setStatus('saving')
    versions.set(postId, (versions.get(postId) ?? 0) + 1)
    try {
      const value = await setSaved(postId, !saved, request.signal)
      if (request.isCurrent() && request.userId === owner) {
        cache.set(postId, { saved: value.saved, checkedAt: Date.now(), relationship })
        revision++
        emit()
        setStatus('idle')
        return value.saved
      }
    } catch { if (request.isCurrent()) setStatus('error') }
    finally { if (request.isCurrent()) pending.current = false; request.finish() }
  }
  return { saved, status, toggle, retry: () => { setStatus('idle'); setAttempt(value => value + 1) } }
}
