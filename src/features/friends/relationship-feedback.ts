import { useSyncExternalStore } from 'react'
import { ApiError } from '../../lib/api-client'

type Feedback = { message: string | null } | null
let feedback: Feedback = null
const listeners = new Set<() => void>()

export function clearRelationshipFeedback() {
  feedback = null
  listeners.forEach(listener => listener())
}

export function reportRelationshipConflict(error: unknown) {
  const message = error instanceof ApiError && error.status < 500 && !error.message.startsWith('HTTP error ')
    ? error.message.trim() : null
  feedback = { message: message || null }
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useRelationshipFeedback() {
  return useSyncExternalStore(subscribe, () => feedback)
}
