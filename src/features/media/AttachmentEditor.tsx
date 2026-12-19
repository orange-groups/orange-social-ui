import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Attachment, useManagedMedia } from './useManagedMedia'
import { ProtectedMedia } from './ProtectedMedia'
function LocalPreview({ file }: { file: File }) {
  const [url, setUrl] = useState('')
  useEffect(() => { let active = true; const next = URL.createObjectURL(file); void Promise.resolve().then(() => { if (active) setUrl(next) }); return () => { active = false; URL.revokeObjectURL(next) } }, [file])
  return file.type.startsWith('image/') ? <img src={url} alt="" /> : <video src={url} controls />
}
function Preview({ item }: { item: Attachment }) {
  return item.file ? <LocalPreview file={item.file} /> : item.url?.startsWith('/media/') ? <ProtectedMedia url={item.url} type={item.type} alt="" /> : <span>{item.type}</span>
}
export function AttachmentEditor({ media, disabled = false, showPicker = true }: { media: ReturnType<typeof useManagedMedia>; disabled?: boolean; showPicker?: boolean }) {
  const { t } = useTranslation('social')
  return <div className="attachment-editor">
    {showPicker && <label>{t('ownPosts.attach')}<input className="feature-file-input" type="file" multiple={media.purpose === 'post'} accept={media.purpose === 'story' ? 'image/jpeg,image/png,image/webp' : 'image/jpeg,image/png,image/webp,video/mp4,video/webm'} disabled={disabled} onChange={event => { media.attach(event.currentTarget.files); event.currentTarget.value = '' }} /></label>}
    {media.invalid && <p role="alert">{t('ownPosts.invalid')}</p>}
    <ol>{media.items.map((item, index) => <li key={item.id}><Preview item={item} /><span>{item.file?.name ?? t('ownPosts.image', { number: index + 1 })}</span>
      <button className="feature-control" type="button" disabled={disabled || index === 0} onClick={() => media.move(item.id, -1)} aria-label={t('media.moveUp', { number: index + 1 })}>↑</button>
      <button className="feature-control" type="button" disabled={disabled || index === media.items.length - 1} onClick={() => media.move(item.id, 1)} aria-label={t('media.moveDown', { number: index + 1 })}>↓</button>
      <button className="feature-control" type="button" disabled={disabled} onClick={() => void media.discard(item.id)}>{t('media.remove')}</button>
    </li>)}</ol>
  </div>
}
