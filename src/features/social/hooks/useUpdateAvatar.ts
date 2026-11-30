import { useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { updateSessionAvatar, useSession } from '../../auth'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { updateAvatar, removeAvatar } from '../api/profile.api'

const MAX_AVATAR_BYTES = 2 * 1024 * 1024
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
type AvatarStatus = 'idle' | 'uploading' | 'success' | 'invalid' | 'error'

export function useUpdateAvatar() {
  const { user } = useSession()
  const [status, setStatus] = useState<AvatarStatus>('idle')
  const isPending = useRef(false)
  const begin = useAccountRequest()

  async function handleAvatar(file: File | undefined, remove = false) {
    if ((!file && !remove) || !user || isPending.current) return
    if (file && (!file.size || file.size > MAX_AVATAR_BYTES || !AVATAR_TYPES.includes(file.type))) {
      setStatus('invalid')
      return
    }

    const request = begin()
    isPending.current = true
    setStatus('uploading')
    try {
      const { avatarUrl } = remove ? await removeAvatar(request.signal) : await updateAvatar(file!, request.signal)
      if (!request.isCurrent()) return
      updateSessionAvatar(user.id, avatarUrl)
      setStatus('success')
    } catch (error) {
      if (request.isCurrent()) setStatus(error instanceof ApiError && [400, 413, 415].includes(error.status) ? 'invalid' : 'error')
    } finally {
      if (request.isCurrent()) isPending.current = false
      request.finish()
    }
  }

  return { user, status, handleAvatar, deleteAvatar: () => handleAvatar(undefined, true) }
}
