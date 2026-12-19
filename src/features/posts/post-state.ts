import { useSyncExternalStore } from 'react'
import { getSession, subscribeSession } from '../auth/session.store'
import type { PersonalPost } from './api/posts.api'

let owner = getSession().user?.id
let revision = 0
const posts = new Map<string, PersonalPost | null>()
const listeners = new Set<() => void>()
function notify(refreshLists = true) { if (refreshLists) revision++; listeners.forEach(listener => listener()) }
subscribeSession(() => {
  const next = getSession().user?.id
  if (owner !== next) { owner = next; posts.clear(); notify() }
})
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
export function publishPost(post: PersonalPost, accountId: string, refreshLists = true) {
  if (getSession().user?.id !== accountId || owner !== accountId) return
  const current = posts.get(post.id)
  if (current === null || (current && current.revision > post.revision)) return
  posts.set(post.id, post)
  notify(refreshLists)
}
export function removePostSnapshot(id: string, accountId: string) { if (getSession().user?.id !== accountId || owner !== accountId) return; posts.set(id, null); notify() }
export function usePostSnapshot(post: PersonalPost) {
  const current = useSyncExternalStore(subscribe, () => posts.get(post.id))
  if (current === null) return null
  return current && current.revision >= post.revision ? current : post
}
export function usePostRevision() { return useSyncExternalStore(subscribe, () => revision) }

export function patchPostSnapshot(post: PersonalPost, patch: Partial<Pick<PersonalPost, 'commentCount' | 'reactionCount' | 'currentUserReaction'>>, accountId: string) {
  const current = posts.get(post.id)
  if (current === null) return
  publishPost({ ...(current && current.revision >= post.revision ? current : post), ...patch }, accountId, false)
}
