import type { Decision, Device } from './api/devices.api'

const encode = (data: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(data)))
  .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

async function localKey(userId: string, create: boolean) {
  return navigator.locks.request(`orange-device:${userId}`, async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open('orange-chat-keys', 1)
      opening.onupgradeneeded = () => opening.result.createObjectStore('signers')
      opening.onsuccess = () => resolve(opening.result)
      opening.onerror = () => reject(opening.error)
    })
    try {
      const stored = await new Promise<CryptoKeyPair | undefined>((resolve, reject) => {
        const request = db.transaction('signers').objectStore('signers').get(userId)
        request.onsuccess = () => resolve(request.result as CryptoKeyPair | undefined)
        request.onerror = () => reject(request.error)
      })
      if (stored) return stored
      if (!create) throw new Error('Missing device key')
      const pair = await crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify']) as CryptoKeyPair
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('signers', 'readwrite', { durability: 'strict' })
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
        tx.objectStore('signers').add(pair, userId)
      })
      return pair
    } finally { db.close() }
  })
}

export async function devicePublicKey(userId: string) {
  return encode(await crypto.subtle.exportKey('raw', (await localKey(userId, true)).publicKey))
}

export async function signDecision(userId: string, action: Decision, target: Device, signer?: Device) {
  const pair = await localKey(userId, false)
  const publicKey = encode(await crypto.subtle.exportKey('raw', pair.publicKey))
  if (publicKey !== (signer ?? target).publicKey) throw new Error('Device key mismatch')
  const data = ['orange-device-v1', action, userId, target.id, target.publicKey]
  if (action !== 'revoke') {
    if (!('expiresAt' in target) || typeof target.expiresAt !== 'string' || Date.parse(target.expiresAt) <= Date.now())
      throw new Error('Invalid challenge')
    data.push(target.label, target.expiresAt)
  }
  data.push(signer?.id ?? '')
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  return encode(await crypto.subtle.sign('Ed25519', pair.privateKey, bytes))
}
