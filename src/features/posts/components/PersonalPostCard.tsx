import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import type { PersonalPost } from '../api/posts.api'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { FeedPostActions } from '../../feed/components/FeedPostActions'
import { usePostReaction } from '../hooks/usePostReaction'
import { usePostComments } from '../hooks/usePostComments'
import { useSavedPosts } from '../saved-posts-context'
import { PostCommentsPanel } from './PostCommentsPanel'
import { PostOptions } from './PostOptions'
import './post-interactions.css'

const PRIVACY_ICONS = { public: 'globe', friends: 'friends', only_me: 'lock' } as const

export function PersonalPostCard({ post, linkAuthor = false, initialCommentsOpen = false, onChange }: {
  post: PersonalPost
  linkAuthor?: boolean
  initialCommentsOpen?: boolean
  onChange?: (id: string, post: PersonalPost | null) => void
}) {
  const { t, i18n } = useTranslation(['social', 'home'])
  const { reaction, reactionCount, status, react } = usePostReaction(post)
  const path = `/posts/${encodeURIComponent(post.id)}`
  const [isCommentsOpen, setCommentsOpen] = useState(initialCommentsOpen)
  const panelId = useId()
  const comments = usePostComments(post, isCommentsOpen)
  const { posts, toggleSaved } = useSavedPosts()
  const isSaved = posts.some(item => item.id === post.id)
  const saveLabel = t(isSaved ? 'unsave' : 'save', { ns: 'home' })
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  return <article className="feed-card feed-post-card personal-post" id={linkAuthor ? `feed-post-${post.id}` : undefined}>
    <header className="feed-person">
      <MemberAvatar user={post.author} />
      <div>
        <strong>{linkAuthor ? <Link to={`/profile/${encodeURIComponent(post.author.id)}`}>{post.author.fullName}</Link> : post.author.fullName}</strong>
        <small>
          <Link to={path}>
            <time dateTime={post.createdAt}>{date.format(new Date(post.createdAt))}</time>
          </Link>
          {post.updatedAt > post.createdAt && <span>{t('postOptions.edited')}</span>}
          <span className="post-privacy">
            <FeedIcon name={PRIVACY_ICONS[post.privacy]} />
            {t(`ownPosts.${post.privacy}`)}
          </span>
        </small>
      </div>
      <button type="button" className="feed-icon-button feed-save" aria-label={saveLabel}
        title={saveLabel} aria-pressed={isSaved} onClick={() => toggleSaved(post)}>
        <FeedIcon name="save" />
      </button>
      {onChange && (post.permissions?.canEdit || post.permissions?.canDelete) &&
        <PostOptions post={post} onChange={onChange} />}
    </header>
    {post.content && <p className="feed-post-copy">{post.content}</p>}
    {post.media.length > 0 && <div className="feed-media-grid">
      {post.media.map((media, index) => media.type === 'image'
        ? <img key={media.id} src={media.url} alt={t('ownPosts.image', { number: index + 1 })} loading="lazy" />
        : <video key={media.id} src={media.url} controls preload="metadata" aria-label={t('ownPosts.video')} />)}
    </div>}
    <div className="feed-post-stats">
      <span>
        {reactionCount > 0 && <span className="feed-heart-dot"><FeedIcon name={reaction === 'like' ? 'like' : 'heart'} /></span>}
        {t('friendFeed.reactions', { ns: 'home', count: reactionCount })}
      </span>
      <span>{t('comments', { ns: 'home', count: comments.commentCount })}</span>
    </div>
    <FeedPostActions reaction={reaction} isReacting={status === 'saving'} onReact={react}
      shareData={post.privacy === 'only_me' ? undefined : { url: new URL(path, window.location.origin).href }}
      commentsId={panelId} isCommentsOpen={isCommentsOpen} isSending={comments.sendStatus === 'sending'}
      onToggleComments={() => {
        if (!isCommentsOpen) comments.retry()
        setCommentsOpen(!isCommentsOpen)
      }} />
    {status === 'error' && <p className="post-interaction-error" role="alert">{t('postReactions.error')}</p>}
    {isCommentsOpen && <PostCommentsPanel panelId={panelId} comments={comments} />}
  </article>
}
