import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import type { WriteFailure } from '../../../lib/api-client'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { FeedPostActions } from '../../feed/components/FeedPostActions'
import { ProtectedMedia } from '../../media/ProtectedMedia'
import type { PostComment } from '../api/post-comments.api'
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
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const [activeIndex, setActiveIndex] = useState(initialIndex)
  const [failedId, setFailedId] = useState<string>()
  const [isCommentsOpen, setCommentsOpen] = useState(Boolean(user))
  const [replyTarget, setReplyTarget] = useState<PostComment | null>(null)
  const [expandedRootId, setExpandedRootId] = useState<string | null>(null)
  const panelId = useId()

  async function submitComment() {
    const target = replyTarget
    const sent = await comments.send(target?.id)
    if (sent && target) {
      setExpandedRootId(target.parentId ?? target.id)
      setReplyTarget(null)
    }
  }

  const media = post.media
  const hasMedia = media.length > 0
  const hasMultiple = media.length > 1
  const safeIndex = hasMedia ? ((activeIndex % media.length) + media.length) % media.length : 0
  const currentMedia = hasMedia ? media[safeIndex] : undefined
  const path = `/posts/${encodeURIComponent(post.id)}`
  const move = (offset: number) => setActiveIndex(current => (current + offset + media.length) % media.length)
  const showFooter = Boolean(user) && isCommentsOpen && comments.state.status === 'ready'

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
      <div className="post-zoom-topbar">
        <h2 className="post-zoom-title">{t('postZoom.authorTitle', { name: post.author.fullName })}</h2>
        <button type="button" className="post-zoom-close feed-icon-button" aria-label={t('close', { ns: 'home' })} onClick={onClose}>
          <FeedIcon name="close" />
        </button>
      </div>

      <div className="post-zoom-body">
        <PostHeader
          post={post}
          linkAuthor={linkAuthor}
          initialSaved={initialSaved}
          onUnsave={onUnsave}
          onHideRecommendation={onHideRecommendation ? () => { onClose(); onHideRecommendation() } : undefined}
          isHidingRecommendation={isHidingRecommendation}
        />
        {post.content && <p className="feed-post-copy">{post.content}</p>}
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
        {isCommentsOpen && <PostCommentsPanel panelId={panelId} comments={comments} hideComposer
          forceOpenRootId={expandedRootId}
          onReplyTo={comment => {
            setReplyTarget(comment)
            setCommentsOpen(true)
            requestAnimationFrame(() => composerRef.current?.focus())
          }} />}
      </div>

      {showFooter && user && <footer className="post-zoom-footer">
        <form className="post-zoom-composer" onSubmit={event => { event.preventDefault(); void submitComment() }}>
          <MemberAvatar user={user} />
          <div className="post-zoom-composer-field">
            {replyTarget?.author && <span className="post-zoom-reply-chip">
              @{replyTarget.author.fullName}
              <button type="button" aria-label={t('postManage.cancel')} onClick={() => setReplyTarget(null)}>×</button>
            </span>}
            <textarea
              ref={composerRef}
              aria-label={t('postComments.placeholder')}
              placeholder={t('postComments.placeholder')}
              rows={1}
              maxLength={1000}
              value={comments.draft}
              disabled={comments.sendStatus === 'sending'}
              onChange={event => comments.changeDraft(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Backspace' && !comments.draft && replyTarget) {
                  setReplyTarget(null)
                }
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  if (comments.draft.trim() && comments.sendStatus !== 'sending') void submitComment()
                }
              }}
            />
            <button type="submit" className="feed-primary post-zoom-send"
              disabled={!comments.draft.trim() || comments.sendStatus === 'sending'}>
              {t(comments.sendStatus === 'sending' ? 'postComments.sending' : 'postComments.send')}
            </button>
          </div>
        </form>
        {comments.sendStatus === 'error' && <p className="post-interaction-error" role="alert">{t('postComments.sendError')}</p>}
        {typeof comments.sendStatus === 'object' && <RateLimitNotice {...comments.sendStatus} />}
      </footer>}
    </div>
  </dialog>
}
