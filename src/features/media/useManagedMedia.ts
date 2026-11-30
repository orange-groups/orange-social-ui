import { useRef, useState } from 'react'
import { useAccountRequest } from '../../hooks/useAccountRequest'
import { cancelAsset, uploadAsset } from './media.api'
import type { MediaAsset } from './media.api'

export type Attachment = { id: string; type: 'image' | 'video'; url?: string; file?: File }
const IMAGES = ['image/jpeg', 'image/png', 'image/webp'], VIDEOS = ['video/mp4', 'video/webm']
export function useManagedMedia(initial: Attachment[] = [], purpose: 'post' | 'story' = 'post') {
  const [items, setItems] = useState(initial)
  const [invalid, setInvalid] = useState(false)
  const uploaded = useRef(new Map<string, MediaAsset>())
  const begin = useAccountRequest()
  function attach(files: FileList | null) {
    if (!files?.length) return
    const selected = [...files]
    const next = [...items, ...selected.map(file => ({ id: crypto.randomUUID(), type: IMAGES.includes(file.type) ? 'image' as const : 'video' as const, file }))]
    if ((purpose === 'story' && (next.length > 1 || next.some(item => item.type !== 'image'))) || selected.some(file => !file.size || ![...IMAGES, ...VIDEOS].includes(file.type) || (IMAGES.includes(file.type) && file.size > 5 * 1024 * 1024))
      || next.filter(item => item.type === 'image').length > 4 || next.filter(item => item.type === 'video').length > 1
      || next.reduce((sum, item) => sum + (item.file?.size ?? 0), 0) > 20 * 1024 * 1024) { setInvalid(true); return }
    setItems(next); setInvalid(false)
  }
  function move(id: string, delta: number) {
    setItems(current => {
      const index = current.findIndex(item => item.id === id), next = index + delta
      if (index < 0 || next < 0 || next >= current.length) return current
      const result = [...current]; [result[index], result[next]] = [result[next], result[index]]; return result
    })
  }
  async function discard(id: string) {
    setItems(current => current.filter(item => item.id !== id))
    const asset = uploaded.current.get(id)
    if (!asset) return
    const request = begin()
    try { await cancelAsset(asset.id, request.signal); if (request.isCurrent()) uploaded.current.delete(id) }
    catch { /* Server cleanup also handles abandoned unattached assets. */ }
    finally { request.finish() }
  }
  async function upload(signal: AbortSignal) {
    const mediaIds: string[] = [], assetIds: string[] = [], mediaOrder: string[] = []
    for (const item of items) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      if (!item.file) { mediaIds.push(item.id); mediaOrder.push(item.id); continue }
      let asset = uploaded.current.get(item.id)
      if (!asset) {
        asset = await uploadAsset(item.file, purpose, item.id, signal)
        if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
        uploaded.current.set(item.id, asset)
      }
      assetIds.push(asset.id); mediaOrder.push(asset.id)
    }
    return { mediaIds, assetIds, mediaOrder }
  }
  async function cancel() { await Promise.allSettled([...uploaded.current.keys()].map(discard)) }
  function clear() { uploaded.current.clear(); setItems([]); setInvalid(false) }
  return { purpose, items, invalid, attach, move, discard, upload, cancel, clear }
}
