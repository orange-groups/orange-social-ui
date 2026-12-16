import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { cancelUpload, createStory, uploadImage } from '../api/stories.api'
import type { Story } from '../api/stories.api'

type Stage = 'idle' | 'uploading' | 'publishing' | 'invalid' | 'failed' | 'limited'

export function useStoryDraft(onCreated: (story: Story) => void) {
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState<string>()
  const [caption, setCaption] = useState('')
  const [audience, setAudience] = useState<Story['audience']>('friends')
  const [stage, setStage] = useState<Stage>('idle')
  const pending = useRef<AbortController | null>(null)
  const uploadId = useRef('')
  const asset = useRef('')
  const retry = useRef<{ payload: string; id: string } | null>(null)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  useEffect(() => () => pending.current?.abort(), [])

  function discard() {
    // Unclaimed uploads also expire server-side if cancellation cannot be delivered.
    if (asset.current) void cancelUpload(asset.current).catch(() => undefined)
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
    const request = new AbortController()
    pending.current = request
    try {
      if (!asset.current) {
        setStage('uploading')
        uploadId.current ||= crypto.randomUUID()
        const result = await uploadImage(file, uploadId.current, request.signal)
        if (request.signal.aborted) return
        asset.current = result.id
      }
      setStage('publishing')
      const payload = JSON.stringify([asset.current, caption.trim(), audience])
      if (retry.current?.payload !== payload) retry.current = { payload, id: crypto.randomUUID() }
      const item = await createStory(asset.current, caption.trim(), audience, retry.current.id, request.signal)
      if (!request.signal.aborted) onCreated(item)
    } catch (error) {
      if (request.signal.aborted) return
      const code = error instanceof ApiError ? error.status : 0
      if (!asset.current && code >= 400) uploadId.current = ''
      if (code === 404) { asset.current = ''; uploadId.current = '' }
      setStage(code === 413 || code === 415 ? 'invalid' : code === 429 ? 'limited' : 'failed')
    } finally {
      pending.current = null
    }
  }

  return {
    preview, choose, discard, caption, setCaption, audience, setAudience, stage, publish,
    invalid: () => setStage('invalid'),
    isBusy: stage === 'uploading' || stage === 'publishing',
  }
}
