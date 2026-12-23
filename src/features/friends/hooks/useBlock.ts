import { useRef, useState } from 'react'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { writeFailure, type WriteFailure } from '../../../lib/api-client'
import { setBlocked } from '../api/blocks.api'
import { announceBlockChange } from '../relationship-store'

export function useBlock(userId: string, blocked: boolean, onSuccess: () => void) {
  const begin = useAccountRequest()
  const pending = useRef(false)
  const [status, setStatus] = useState<'idle' | 'saving' | WriteFailure>('idle')

  async function confirm() {
    if (pending.current) return
    const request = begin()
    pending.current = true
    setStatus('saving')
    try {
      await setBlocked(userId, blocked, request.signal)
      if (!request.isCurrent()) return
      setStatus('idle')
      onSuccess()
      announceBlockChange()
    } catch (error) {
      if (request.isCurrent()) setStatus(writeFailure(error))
    } finally {
      pending.current = false
      request.finish()
    }
  }

  return { status, confirm }
}
