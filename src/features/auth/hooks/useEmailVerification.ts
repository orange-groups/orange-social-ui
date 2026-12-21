import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { ApiError } from '../../../lib/api-client'
import { requestVerificationCode, verifyEmail } from '../api/auth.api'
import { markEmailVerified } from '../session.store'

type Delivery = 'sent' | 'cooldown' | 'failed' | 'idle'
type VerificationError = 'invalidCode' | 'codeRejected' | 'verifyFailed'

function initialDelivery(state: unknown, userId: string) {
  if (state && typeof state === 'object' && 'userId' in state && state.userId === userId &&
    'delivery' in state && 'retryAt' in state && typeof state.retryAt === 'number' &&
    (state.delivery === 'sent' || state.delivery === 'cooldown' || state.delivery === 'failed')) {
    return { status: state.delivery as Delivery, retryAt: state.retryAt }
  }
  return { status: 'idle' as const, retryAt: 0 }
}

export function useEmailVerification(userId: string) {
  const { state } = useLocation()
  const [delivery, setDelivery] = useState(() => initialDelivery(state, userId))
  const [now, setNow] = useState(() => Date.now())
  const [code, setCode] = useState('')
  const [error, setError] = useState<VerificationError>()
  const [pending, setPending] = useState<'send' | 'verify'>()
  const busy = useRef(false)
  const begin = useAccountRequest()
  const seconds = Math.max(0, Math.ceil((delivery.retryAt - now) / 1000))
  const waiting = seconds > 0

  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [waiting])

  function changeCode(value: string) {
    setCode(value.replace(/\D/g, '').slice(0, 6))
    setError(undefined)
  }

  async function submit(action: 'send' | 'verify') {
    if (busy.current || (action === 'send' && waiting)) return
    if (action === 'verify' && code.length !== 6) {
      setError('invalidCode')
      return
    }
    const request = begin()
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20000)])
    busy.current = true
    setPending(action)
    setError(undefined)
    try {
      if (action === 'send') {
        const result = await requestVerificationCode(signal)
        if (!request.isCurrent()) return
        if (result.status === 'verified') {
          markEmailVerified(userId)
          return
        }
        if (result.status === 'sent') setCode('')
        const time = Date.now()
        setNow(time)
        setDelivery({ status: result.status, retryAt: time + result.retryAfterSeconds * 1000 })
      } else {
        const result = await verifyEmail(code, signal)
        if (request.isCurrent() && result.isEmailVerified === true) markEmailVerified(userId)
      }
    } catch (failure) {
      if (!request.isCurrent()) return
      if (action === 'send') setDelivery({ status: 'failed', retryAt: 0 })
      else setError(failure instanceof ApiError && failure.status === 400 ? 'codeRejected' : 'verifyFailed')
    } finally {
      if (request.isCurrent()) setPending(undefined)
      busy.current = false
      request.finish()
    }
  }

  return { code, changeCode, error, pending, delivery: delivery.status, seconds, submit }
}
