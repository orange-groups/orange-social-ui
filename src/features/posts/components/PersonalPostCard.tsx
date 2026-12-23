import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../../auth'
import { FeedPostActions } from '../../feed/components/FeedPostActions'
import type { PersonalPost } from '../api/posts.api'
import { usePostComments } from '../hooks/usePostComments'
import { usePostReaction } from '../hooks/usePostReaction'
import { usePostSnapshot } from '../post-state'
import { PostHeader, PostReactionFeedback, PostStats } from './PostCardParts'
import { PostCommentsPanel } from './PostCommentsPanel'
import { PostMedia } from './PostMedia'
import { PostZoomModal } from './PostZoomModal'
import './post-interactions.css'

type PostCardProps = {
  post: PersonalPost
  linkAuthor?: boolean
  initialCommentsOpen?: boolean
  initialSaved?: boolean
  onUnsave?: (id: string) => void
  onHideRecommendation?: () => void
  isHidingRecommendation?: boolean
  disableZoom?: boolean
}

export function PersonalPostCard(props: PostCardProps) {
  const post = usePostSnapshot(props.post)
  const { t } = useTranslation('social')
  return post ? <PostCardBody {...props} post={post} /> : <p className="feed-card feed-empty" role="status">{t('postComments.notFound')}</p>
}

function PostCardBody({
  post,
  linkAuthor = false,
  initialCommentsOpen = false,
  initialSaved,
  onUnsave,
  onHideRecommendation,
  isHidingRecommendation,
  disableZoom = false,
}: PostCardProps) {
  const { t } = useTranslation(['social', 'home'])
  const { user } = useSession()
  const navigate = useNavigate()
  const { reaction, reactionCount, status, react } = usePostReaction(post)
  const path = `/posts/${encodeURIComponent(post.id)}`
  const [isCommentsOpen, setCommentsOpen] = useState(Boolean(user) && initialCommentsOpen)
  const [zoomIndex, setZoomIndex] = useState<number | null>(null)
  const panelId = useId()
  const isZoomOpen = !disableZoom && zoomIndex !== null
  const comments = usePostComments(post, isCommentsOpen || (Boolean(user) && isZoomOpen))

  function openZoomFromCard(target: EventTarget | null) {
    if (disableZoom) return
    if (window.getSelection()?.toString()) return
    if (target instanceof Element && target.closest('a, button, input, textarea, select, video, label, dialog, .feed-post-actions, .post-comments-panel, .post-options, .post-media')) return
    setZoomIndex(0)
  }

  return <article className="feed-card feed-post-card personal-post" id={linkAuthor ? `feed-post-${post.id}` : undefined}
    data-zoomable={!disableZoom || undefined}
    onClick={event => openZoomFromCard(event.target)}>
    <PostHeader
      post={post}
      linkAuthor={linkAuthor}
      initialSaved={initialSaved}
      onUnsave={onUnsave}
      onHideRecommendation={onHideRecommendation}
      isHidingRecommendation={isHidingRecommendation}
    />
    {post.content && <p className="feed-post-copy"
      data-zoomable={!disableZoom || undefined}
      title={disableZoom ? undefined : t('postZoom.open')}
      onClick={event => {
        if (disableZoom) return
        if (window.getSelection()?.toString()) return
        if (event.target instanceof Element && event.target.closest('a, button, input, textarea, select, video')) return
        event.stopPropagation?.()
        setZoomIndex(0)
      }}>{post.content}</p>}
    <PostMedia media={post.media} privacy={post.privacy} onOpenItem={disableZoom ? undefined : setZoomIndex} />
    <PostStats reaction={reaction} reactionCount={reactionCount} commentCount={comments.commentCount} />
    <FeedPostActions reaction={reaction} isReacting={status === 'saving'} onReact={react}
      onRequireLogin={user ? undefined : () => navigate('/login', { state: { from: path } })}
      shareData={post.privacy === 'only_me' ? undefined : { url: new URL(path, window.location.origin).href }}
      commentsId={panelId} isCommentsOpen={isCommentsOpen} isSending={comments.sendStatus === 'sending'}
      onToggleComments={() => {
        if (!isCommentsOpen) comments.retry()
        setCommentsOpen(!isCommentsOpen)
      }} />
    <PostReactionFeedback status={status} />
    {isCommentsOpen && <PostCommentsPanel panelId={panelId} comments={comments} />}
    {isZoomOpen && <PostZoomModal
      post={post}
      initialIndex={zoomIndex}
      linkAuthor={linkAuthor}
      initialSaved={initialSaved}
      onUnsave={onUnsave}
      onHideRecommendation={onHideRecommendation}
      isHidingRecommendation={isHidingRecommendation}
      reaction={reaction}
      reactionCount={reactionCount}
      reactionStatus={status}
      onReact={react}
      comments={comments}
      onClose={() => setZoomIndex(null)}
    />}
  </article>
}
