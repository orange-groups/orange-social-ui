import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'

export function PostAttachmentPreview({ file, disabled, onRemove }: {
  file: File
  disabled: boolean
  onRemove: () => void
}) {
  const { t } = useTranslation('social')
  const [hasError, setHasError] = useState(false)
  const preview = useCallback((media: HTMLImageElement | HTMLVideoElement | null) => {
    if (!media) return
    const url = URL.createObjectURL(file)
    media.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  return <li>
    {hasError ? <span>{t('ownPosts.previewError', { name: file.name })}</span>
      : file.type.startsWith('video/')
        ? <video ref={preview} controls playsInline preload="metadata" aria-label={file.name} onError={() => setHasError(true)} />
        : <img ref={preview} alt={file.name} onError={() => setHasError(true)} />}
    <button type="button" className="feed-icon-button" aria-label={t('ownPosts.remove', { name: file.name })}
      disabled={disabled} onClick={onRemove}><FeedIcon name="close" /></button>
  </li>
}
