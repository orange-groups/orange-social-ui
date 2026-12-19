import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { cancelAsset, uploadAsset } from '../../media/media.api'
import { createStory } from '../stories.api'
import type { Story } from '../stories.api'

type Stage = 'idle' | 'uploading' | 'publishing' | 'invalid' | 'failed' | 'limited'

export function useStoryDraft(onCreated: (story: Story) => void) {
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState<string>()
  const [caption, setCaption] = useState('')
  const [audience, setAudience] = useState<Story['audience']>('friends')
  const [stage, setStage] = useState<Stage>('idle')
  const begin = useAccountRequest()
  const pending = useRef(false)
  const uploadId = useRef('')
  const asset = useRef('')
  const retry = useRef<{ payload: string; id: string } | null>(null)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function discard() {
    // Unclaimed uploads also expire server-side if cancellation cannot be delivered.
    if (asset.current) void cancelAsset(asset.current, AbortSignal.timeout(15000)).catch(() => undefined)
    asset.current = ''
    uploadId.current = ''
    retry.current = null
    setFile(undefined)
    setPreview(undefined)
    setStage('idle')
  }

  function choose(next: File) {
    discard()
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type) || !next.size || next.size > 5 * 1024 * 1024) {
      setStage('invalid')
      return
    }
    setFile(next)
    setPreview(URL.createObjectURL(next))
  }

  async function publish() {
    if (!file || pending.current || stage === 'invalid') return
    const request = begin()
    pending.current = true
    try {
      if (!asset.current) {
        setStage('uploading')
        uploadId.current ||= crypto.randomUUID()
        const result = await uploadAsset(file, 'story', uploadId.current, request.signal)
        if (!request.isCurrent()) return
        asset.current = result.id
      }
      setStage('publishing')
      const payload = JSON.stringify([asset.current, caption.trim(), audience])
      if (retry.current?.payload !== payload) retry.current = { payload, id: crypto.randomUUID() }
      const item = await createStory(asset.current, caption.trim(), audience, retry.current.id, request.signal)
      if (request.isCurrent()) onCreated(item)
    } catch (error) {
      if (!request.isCurrent()) return
      const code = error instanceof ApiError ? error.status : 0
      if (code === 404 || code === 409) { asset.current = ''; uploadId.current = '' }
      setStage(code === 413 || code === 415 ? 'invalid' : code === 429 ? 'limited' : 'failed')
    } finally {
      pending.current = false
      request.finish()
    }
  }

  return {
    preview, choose, discard, caption, setCaption, audience, setAudience, stage, publish,
    invalid: () => setStage('invalid'),
    isBusy: stage === 'uploading' || stage === 'publishing',
  }
}
