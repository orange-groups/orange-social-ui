import { apiRequest } from '../../../lib/api-client'

export type Device = { id: string; publicKey: string; label: string }
export type Challenge = Device & { expiresAt: string }
export type DeviceList = { current: string | null; devices: Device[]; requests: (Challenge & { own: boolean })[] }
export type Decision = 'prove' | 'approve' | 'reject' | 'cancel' | 'revoke'

export function listDevices(signal: AbortSignal) {
  return apiRequest<DeviceList>('/chat/devices', { signal })
}

export function challenge(publicKey: string, label: string, signal: AbortSignal) {
  return apiRequest<Challenge>('/chat/devices', { method: 'POST', body: JSON.stringify({ publicKey, label }), signal })
}

export function decide(id: string, action: Decision, signature: string, signal: AbortSignal) {
  return apiRequest<{ status: string }>(`/chat/device-requests/${encodeURIComponent(id)}/decision`, {
    method: 'POST', body: JSON.stringify({ action, signature }), signal,
  })
}
