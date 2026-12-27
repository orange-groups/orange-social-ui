import { useEffect, useRef, useState } from 'react'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { challenge, decide, listDevices, type Decision, type Device, type DeviceList } from '../api/devices.api'
import { devicePublicKey, signDecision } from '../device-key'
import { useChatRealtime } from '../chat-context'

function browserLabel() {
  const ua = navigator.userAgent
  const browser = /Edg/.test(ua) ? 'Edge' : /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Web'
  const os = ua.match(/Android|Windows|iPhone|iPad|Mac OS|Linux/)?.[0] ?? 'Web'
  return `${browser} (${os})`
}

export function useChatDevices(userId: string) {
  const { revision } = useChatRealtime()
  const begin = useAccountRequest()
  const [list, setList] = useState<DeviceList>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [now, setNow] = useState(Date.now)
  const active = useRef(false)
  const refresh = () => setReload(n => n + 1)

  useEffect(() => {
    const c = new AbortController()
    void listDevices(c.signal).then(data => {
      if (!c.signal.aborted) setList(data)
    }, () => { if (!c.signal.aborted) setFailed(true) })
    return () => c.abort()
  }, [revision, reload, userId])

  useEffect(() => {
    const poll = window.setInterval(refresh, 15000)
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => { clearInterval(poll); clearInterval(tick) }
  }, [])

  async function act(action: Decision, target?: Device) {
    if (active.current || !list) return
    const request = begin()
    active.current = true
    setBusy(true)
    setFailed(false)
    try {
      if (!request.isCurrent() || request.userId !== userId) return
      if (action === 'prove') {
        const key = await devicePublicKey(userId)
        target = await challenge(key, browserLabel(), request.signal)
      }
      if (!target) throw new Error('Missing target')
      const signer = list.devices.find(d => d.id === list.current)
      const signature = await signDecision(userId, action, target, signer)
      await decide(target.id, action, signature, request.signal)
    } catch {
      if (request.isCurrent()) setFailed(true)
    } finally {
      active.current = false
      if (request.isCurrent()) { setBusy(false); refresh() }
      request.finish()
    }
  }
  return { list, busy, failed, act, now, retry: () => { setFailed(false); refresh() } }
}
