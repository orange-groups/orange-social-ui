import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import type { WriteFailure } from '../../../lib/api-client'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { FeedPostActions } from '../../feed/components/FeedPostActions'
import { ProtectedMedia } from '../../media/ProtectedMedia'
import type { PersonalPost, PostReaction } from '../api/posts.api'
import type { usePostComments } from '../hooks/usePostComments'
import { PostHeader, PostReactionFeedback, PostStats } from './PostCardParts'
import { PostCommentsPanel } from './PostCommentsPanel'

export function PostZoomModal({
  post,
  initialIndex,
  linkAuthor = false,
  initialSaved,
  onUnsave,
  onHideRecommendation,
  isHidingRecommendation,
  reaction,
  reactionCount,
  reactionStatus,
  onReact,
  comments,
  onClose,
}: {
  post: PersonalPost
  initialIndex: number
  linkAuthor?: boolean
  initialSaved?: boolean
  onUnsave?: (id: string) => void
  onHideRecommendation?: () => void
  isHidingRecommendation?: boolean
  reaction: PostReaction | null
  reactionCount: number
  reactionStatus: 'idle' | 'saving' | WriteFailure
  onReact: (reaction: PostReaction) => void
  comments: ReturnType<typeof usePostComments>
  onClose: () => void
}) {
  const { t } = useTranslation(['social', 'home'])
  const { user } = useSession()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const [activeIndex, setActiveIndex] = useState(initialIndex)
  const [failedId, setFailedId] = useState<string>()
  const [isCommentsOpen, setCommentsOpen] = useState(Boolean(user))
  const panelId = useId()

  const media = post.media
  const hasMedia = media.length > 0
  const hasMultiple = media.length > 1
  const safeIndex = hasMedia ? ((activeIndex % media.length) + media.length) % media.length : 0
  const currentMedia = hasMedia ? media[safeIndex] : undefined
  const path = `/posts/${encodeURIComponent(post.id)}`
  const move = (offset: number) => setActiveIndex(current => (current + offset + media.length) % media.length)

  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])

  function renderStageMedia() {
    if (!currentMedia) return null
    const alt = currentMedia.type === 'image' ? t('ownPosts.image', { number: safeIndex + 1 }) : t('ownPosts.video')
    if (currentMedia.url.startsWith('/media/')) {
      return <ProtectedMedia key={currentMedia.id} url={currentMedia.url} type={currentMedia.type} loading="eager" alt={alt} />
    }
    if (post.privacy !== 'public') return <p role="status">{t('media.loadError')}</p>
    if (currentMedia.type === 'image') {
      return failedId === currentMedia.id
        ? <p role="alert">{t('gallery.error')}</p>
        : <img key={currentMedia.id} src={currentMedia.url} alt={alt} onError={() => setFailedId(currentMedia.id)} />
    }
    return <video key={currentMedia.id} src={currentMedia.url} controls preload="metadata" aria-label={alt} />
  }

  return <dialog className="post-zoom-dialog" data-has-media={hasMedia} ref={dialog} aria-label={t('postZoom.title')}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}
    onKeyDown={event => {
      if (!hasMultiple || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      move(event.key === 'ArrowRight' ? 1 : -1)
    }}>
    <div className="post-zoom-shell">
      <button type="button" className="post-zoom-close feed-icon-button" aria-label={t('close', { ns: 'home' })} onClick={onClose}>
        <FeedIcon name="close" />
      </button>
      {hasMedia && <div className="post-zoom-stage"
        onTouchStart={event => {
          const point = event.touches[0]
          touch.current = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null
        }}
        onTouchEnd={event => {
          if (!touch.current || !hasMultiple) return
          const dx = event.changedTouches[0].clientX - touch.current.x
          const dy = event.changedTouches[0].clientY - touch.current.y
          touch.current = null
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1)
        }}>
        {hasMultiple && <span className="post-zoom-counter" role="status">
          {t('gallery.position', { number: safeIndex + 1, total: media.length })}
        </span>}
        <div className="post-zoom-media-box">
          {renderStageMedia()}
        </div>
        {hasMultiple && <>
          <button type="button" className="post-zoom-nav post-zoom-prev" aria-label={t('gallery.previous')} onClick={() => move(-1)}>
            <FeedIcon name="back" />
          </button>
          <button type="button" className="post-zoom-nav post-zoom-next" aria-label={t('gallery.next')} onClick={() => move(1)}>
            <FeedIcon name="arrow" />
          </button>
        </>}
      </div>}
      <div className="post-zoom-sidebar">
        <PostHeader
          post={post}
          linkAuthor={linkAuthor}
          initialSaved={initialSaved}
          onUnsave={onUnsave}
          onHideRecommendation={onHideRecommendation ? () => { onClose(); onHideRecommendation() } : undefined}
          isHidingRecommendation={isHidingRecommendation}
        />
        {post.content && <p className="feed-post-copy">{post.content}</p>}
        <PostStats reaction={reaction} reactionCount={reactionCount} commentCount={comments.commentCount} />
        <FeedPostActions
          reaction={reaction}
          isReacting={reactionStatus === 'saving'}
          onReact={onReact}
          onRequireLogin={user ? undefined : () => { onClose(); navigate('/login', { state: { from: path } }) }}
          shareData={post.privacy === 'only_me' ? undefined : { url: new URL(path, window.location.origin).href }}
          commentsId={panelId}
          isCommentsOpen={isCommentsOpen}
          isSending={comments.sendStatus === 'sending'}
          onToggleComments={() => {
            if (!isCommentsOpen) comments.retry()
            setCommentsOpen(current => !current)
          }}
        />
        <PostReactionFeedback status={reactionStatus} />
        {isCommentsOpen && <PostCommentsPanel panelId={panelId} comments={comments} />}
      </div>
    </div>
  </dialog>
}
