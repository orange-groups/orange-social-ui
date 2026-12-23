import { useEffect, useState } from 'react'
import { useSession } from '../../auth'
import { useRelationshipRevision, type FollowSummary } from '../../friends'
import { ApiError } from '../../../lib/api-client'
import { getPublicProfile } from '../api/profile.api'
import type { PublicProfile } from '../api/profile.api'

type ProfileState = { status: 'loading' | 'notFound' | 'error' }
  | { status: 'loaded'; profile: PublicProfile }

export function usePublicProfile(userId: string) {
  const { user } = useSession()
  const audience = user ? 'member' : 'guest'
  const revision = useRelationshipRevision()
  const requestKey = `${user?.id}:${userId}:${revision}`
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [state, setState] = useState<ProfileState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void getPublicProfile(userId, controller.signal, audience).then(
      profile => {
        if (controller.signal.aborted) return
        setState({ status: 'loaded', profile })
        setLoadedKey(requestKey)
      },
      error => {
        if (controller.signal.aborted) return
        setLoadedKey(requestKey)
        setState({ status: error instanceof ApiError && [400, 404].includes(error.status) ? 'notFound' : 'error' })
      },
    )
    return () => controller.abort()
  }, [userId, attempt, requestKey, audience])

  function retry() {
    setState({ status: 'loading' })
    setAttempt(current => current + 1)
  }

  function updateFollow(summary: FollowSummary) {
    setState(current => current.status === 'loaded'
      ? { status: 'loaded', profile: { ...current.profile, ...summary } } : current)
  }

  return { state: loadedKey === requestKey ? state : { status: 'loading' } as const, retry, updateRelationship: retry, updateFollow }
}
