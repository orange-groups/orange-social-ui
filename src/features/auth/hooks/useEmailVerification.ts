import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { ApiError } from '../../../lib/api-client'
import { requestVerificationLink, verifyEmail } from '../api/auth.api'
import { markEmailVerified } from '../session.store'

type Delivery = 'sent' | 'cooldown' | 'failed' | 'idle'
const CHANNEL = 'orange-email-verified'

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
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const begin = useAccountRequest()
  const seconds = Math.max(0, Math.ceil((delivery.retryAt - now) / 1000))
  const waiting = seconds > 0

  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [waiting])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(CHANNEL)
    channel.onmessage = event => {
      if (event.data === userId) markEmailVerified(userId)
    }
    return () => channel.close()
  }, [userId])

  async function send() {
    if (busy.current || waiting) return
    const request = begin()
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20000)])
    busy.current = true
    setPending(true)
    try {
      const result = await requestVerificationLink(signal)
      if (!request.isCurrent()) return
      if (result.status === 'verified') return markEmailVerified(userId)
      const time = Date.now()
      setNow(time)
      setDelivery({ status: result.status, retryAt: time + result.retryAfterSeconds * 1000 })
    } catch {
      if (request.isCurrent()) setDelivery({ status: 'failed', retryAt: 0 })
    } finally {
      if (request.isCurrent()) setPending(false)
      busy.current = false
      request.finish()
    }
  }

  return { pending, delivery: delivery.status, seconds, send }
}

export function useConfirmEmail(token: string) {
  const valid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.[a-f0-9]{64}$/.test(token)
  const [status, setStatus] = useState<'ready' | 'pending' | 'verified' | 'rejected' | 'failed'>(valid ? 'ready' : 'rejected')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])

  async function confirm() {
    if (active.current || (status !== 'ready' && status !== 'failed')) return
    const controller = new AbortController()
    active.current = controller
    setStatus('pending')
    try {
      const result = await verifyEmail(token, AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]))
      if (controller.signal.aborted) return
      if (!result.isEmailVerified || result.userId !== token.split('.')[0]) {
        setStatus('failed')
        return
      }
      markEmailVerified(result.userId)
      setStatus('verified')
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(CHANNEL)
        channel.postMessage(result.userId)
        channel.close()
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setStatus(error instanceof ApiError && [400, 409].includes(error.status) ? 'rejected' : 'failed')
      }
    } finally {
      active.current = null
    }
  }
  return { status, confirm }
}
