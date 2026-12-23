import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { updateSessionFullName, useSession } from '../../auth'
import { useRelationshipRevision } from '../../friends'
import { getPersonalProfile, updatePersonalProfile } from '../api/personal-profile.api'
import type { PersonalProfile, PersonalProfilePatch } from '../api/personal-profile.api'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { updateCover, removeCover } from '../api/profile.api'

const MAX_COVER_BYTES = 5 * 1024 * 1024
const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp']
type CoverStatus = 'idle' | 'uploading' | 'success' | 'invalid' | 'error'

export type PersonalProfileState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; profile: PersonalProfile }

export function usePersonalProfile() {
  const { user } = useSession()
  const followRevision = useRelationshipRevision('following')
  const begin = useAccountRequest()
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<PersonalProfileState>({ status: 'loading' })
  const [coverStatus, setCoverStatus] = useState<CoverStatus>('idle')
  const isCoverPending = useRef(false)
  const canUpdateCover = !!user && state.status === 'loaded' && state.profile.id === user.id

  useEffect(() => {
    const controller = new AbortController()
    void getPersonalProfile(controller.signal).then(
      profile => { if (!controller.signal.aborted) setState({ status: 'loaded', profile }) },
      () => { if (!controller.signal.aborted) setState({ status: 'error' }) },
    )
    return () => controller.abort()
  }, [attempt, user?.id, followRevision])

  function retry() {
    setState({ status: 'loading' })
    setAttempt(current => current + 1)
  }

  async function save(changes: PersonalProfilePatch) {
    const profile = await updatePersonalProfile(changes)
    setState(current => current.status === 'loaded' && current.profile.id === profile.id
      ? { status: 'loaded', profile: { ...profile, coverUrl: current.profile.coverUrl } }
      : { status: 'loaded', profile })
    if (changes.fullName !== undefined) updateSessionFullName(profile.id, profile.fullName)
  }

  async function saveCover(file: File | undefined, remove = false) {
    if ((!file && !remove) || !user || !canUpdateCover || isCoverPending.current) return
    if (file && (!file.size || file.size > MAX_COVER_BYTES || !COVER_TYPES.includes(file.type))) {
      setCoverStatus('invalid')
      return
    }

    const request = begin()
    isCoverPending.current = true
    setCoverStatus('uploading')
    try {
      const { coverUrl } = remove ? await removeCover(request.signal) : await updateCover(file!, request.signal)
      if (!request.isCurrent()) return
      setState(current => current.status === 'loaded' && current.profile.id === user.id
        ? { status: 'loaded', profile: { ...current.profile, coverUrl } }
        : current)
      setCoverStatus('success')
    } catch (error) {
      if (request.isCurrent()) setCoverStatus(error instanceof ApiError && [400, 413, 415].includes(error.status) ? 'invalid' : 'error')
    } finally {
      if (request.isCurrent()) isCoverPending.current = false
      request.finish()
    }
  }

  return { state, retry, save, coverStatus, canUpdateCover, saveCover, deleteCover: () => saveCover(undefined, true) }
}
