import { useRef, useState } from 'react'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { writeFailure, type WriteFailure } from '../../../lib/api-client'
import { setFollowing, type FollowSummary } from '../api/follows.api'
import { announceFollowChange } from '../relationship-store'

export function useFollow(userId: string, onChange: (summary: FollowSummary) => void) {
  const begin = useAccountRequest()
  const pending = useRef(false)
  const [status, setStatus] = useState<'idle' | 'saving' | WriteFailure>('idle')

  async function update(follow: boolean) {
    if (pending.current) return
    const request = begin()
    pending.current = true
    setStatus('saving')
    try {
      const summary = await setFollowing(userId, follow, request.signal)
      if (!request.isCurrent()) return
      setStatus('idle')
      onChange(summary)
      announceFollowChange()
    } catch (error) {
      if (request.isCurrent()) setStatus(writeFailure(error))
    } finally {
      pending.current = false
      request.finish()
    }
  }

  return { status, update }
}
