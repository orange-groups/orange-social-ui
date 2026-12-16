import { useEffect, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import type { FriendRelationship } from '../../friends'
import { getPublicProfile } from '../api/profile.api'
import type { PublicProfile } from '../api/profile.api'

type ProfileState = { status: 'loading' | 'notFound' | 'error' }
  | { status: 'loaded'; profile: PublicProfile }

export function isProfileId(id: string) {
  return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)
}

export function usePublicProfile(userId?: string) {
  const [result, setResult] = useState<ProfileState & { userId: string }>()
  const [attempt, setAttempt] = useState(0)
  const state: ProfileState = result && result.userId === userId ? result : { status: 'loading' }

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    void getPublicProfile(userId, controller.signal).then(
      profile => { if (!controller.signal.aborted) setResult({ userId, status: 'loaded', profile }) },
      error => {
        if (controller.signal.aborted) return
        setResult({ userId, status: error instanceof ApiError && [400, 404].includes(error.status) ? 'notFound' : 'error' })
      },
    )
    return () => controller.abort()
  }, [userId, attempt])

  function retry() {
    setResult(undefined)
    setAttempt(current => current + 1)
  }

  function updateRelationship(relationship: FriendRelationship) {
    setResult(current => current?.status === 'loaded' && current.userId === userId
      ? { ...current, profile: { ...current.profile, relationship } }
      : current)
    if (relationship.status === 'friends') setAttempt(current => current + 1)
  }

  return { state, retry, updateRelationship }
}
