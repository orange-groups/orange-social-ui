import { useEffect, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { storyImage } from '../api/stories.api'

export function useStoryImage(path: string | undefined, preview = false) {
  const [image, setImage] = useState<{ path: string; src?: string; error?: 'unavailable' | 'loadError' }>()
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    let url: string | undefined
    void storyImage(path, preview, controller.signal).then(blob => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob)
      setImage({ path, src: url })
    }, error => {
      if (!controller.signal.aborted) {
        setImage({ path, error: error instanceof ApiError && error.status === 404 ? 'unavailable' : 'loadError' })
      }
    })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [path, preview])
  return path && image?.path === path ? image : undefined
}
