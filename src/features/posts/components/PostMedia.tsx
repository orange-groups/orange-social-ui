import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { PersonalPost } from '../api/posts.api'
import './post-media.css'

type Media = PersonalPost['media']

export function PostMedia({ media, saved = false }: { media: Media; saved?: boolean }) {
  const { t } = useTranslation('social')
  const [selected, setSelected] = useState<string>()
  const photos = media.filter(item => item.type === 'image')
  const index = photos.findIndex(photo => photo.id === selected)
  if (!media.length) return null

  return <>
    <div className={saved ? 'saved-card-media' : 'feed-media-grid'} data-single={media.length === 1 || undefined}>
      {media.map((item, position) => item.type === 'image'
        ? <button key={item.id} type="button" className="post-photo" aria-haspopup="dialog"
          aria-label={t('gallery.open', { number: position + 1 })} onClick={() => setSelected(item.id)}>
          <img src={item.url} alt={t('ownPosts.image', { number: position + 1 })} loading="lazy" />
        </button>
        : <video key={item.id} src={item.url} controls preload="metadata" aria-label={t('ownPosts.video')} />)}
    </div>
    {index !== -1 && <PhotoViewer photos={photos} index={index} select={setSelected} />}
  </>
}

function PhotoViewer({ photos, index, select }: { photos: Media; index: number; select: (id?: string) => void }) {
  const { t } = useTranslation(['social', 'home'])
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const [failed, setFailed] = useState<string>()
  const photo = photos[index]
  const canNavigate = photos.length > 1
  const move = (offset: number) => select(photos[(index + offset + photos.length) % photos.length].id)

  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])

  return <dialog className="post-viewer" ref={dialog} aria-label={t('gallery.title')}
    onCancel={event => { event.preventDefault(); select() }}
    onKeyDown={event => {
      if (event.key === 'ArrowRight') move(1)
      if (event.key === 'ArrowLeft') move(-1)
    }}
    onTouchStart={event => {
      const point = event.touches[0]
      touch.current = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null
    }}
    onTouchEnd={event => {
      if (!touch.current) return
      const dx = event.changedTouches[0].clientX - touch.current.x
      const dy = event.changedTouches[0].clientY - touch.current.y
      touch.current = null
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1)
    }}>
    <div className="post-viewer-bar">
      <span role="status">{t('gallery.position', { number: index + 1, total: photos.length })}</span>
      <button type="button" aria-label={t('close', { ns: 'home' })} onClick={() => select()}><FeedIcon name="close" /></button>
    </div>
    <div className="post-viewer-stage" onClick={event => { if (event.target === event.currentTarget) select() }}>
      {failed === photo.id ? <p role="alert">{t('gallery.error')}</p> :
        <img key={photo.id} src={photo.url} alt={t('ownPosts.image', { number: index + 1 })} onError={() => setFailed(photo.id)} />}
    </div>
    {canNavigate && <div className="post-viewer-nav">
      <button type="button" aria-label={t('gallery.previous')} onClick={() => move(-1)}><FeedIcon name="back" /></button>
      <button type="button" aria-label={t('gallery.next')} onClick={() => move(1)}><FeedIcon name="arrow" /></button>
    </div>}
  </dialog>
}
