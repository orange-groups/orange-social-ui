import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { PersonalPost } from '../api/posts.api'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { usePostReaction } from '../hooks/usePostReaction'
import { usePostComments } from '../hooks/usePostComments'
import { PostCommentsPanel } from './PostCommentsPanel'
import './post-interactions.css'

export function PersonalPostCard({ post, linkAuthor = false, initialCommentsOpen = false }: {
  post: PersonalPost
  linkAuthor?: boolean
  initialCommentsOpen?: boolean
}) {
  const { t, i18n } = useTranslation(['social', 'home'])
  const { isLoved, reactionCount, status, toggleLove } = usePostReaction(post)
  const [isCommentsOpen, setCommentsOpen] = useState(initialCommentsOpen)
  const panelId = useId()
  const comments = usePostComments(post, isCommentsOpen)
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  return <article className="feed-card feed-post-card" id={linkAuthor ? `feed-post-${post.id}` : undefined}>
    <header className="feed-person">
      {post.author.avatarUrl
        ? <img className="feed-avatar" src={post.author.avatarUrl} alt="" />
        : <span className="feed-avatar feed-self" aria-hidden="true">{post.author.fullName.charAt(0).toUpperCase()}</span>}
      <div>
        <strong>{linkAuthor ? <Link to={`/profile/${encodeURIComponent(post.author.id)}`}>{post.author.fullName}</Link> : post.author.fullName}</strong>
        <small>
          <time dateTime={post.createdAt}>{date.format(new Date(post.createdAt))}</time>
          {' · '}{t(`ownPosts.${post.privacy}`)}
        </small>
      </div>
    </header>
    {post.content && <p className="feed-post-copy">{post.content}</p>}
    {post.media.length > 0 && <div className="feed-media-grid">{post.media.map((media, index) => media.type === 'image'
      ? <img key={media.id} src={media.url} alt={t('ownPosts.image', { number: index + 1 })} loading="lazy" />
      : <video key={media.id} src={media.url} controls preload="metadata" aria-label={t('ownPosts.video')} />)}</div>}
    <div className="feed-post-stats">
      <span>{t('friendFeed.reactions', { ns: 'home', count: reactionCount })}</span>
      <span>{t('comments', { ns: 'home', count: comments.commentCount })}</span>
    </div>
    <div className="post-interaction-actions">
      <button type="button" aria-pressed={isLoved} disabled={status === 'saving'} onClick={() => void toggleLove()}>
        <FeedIcon name="heart" />{t('postReactions.love')}
      </button>
      <button type="button" aria-expanded={isCommentsOpen} aria-controls={isCommentsOpen ? panelId : undefined}
        disabled={comments.sendStatus === 'sending'} onClick={() => {
          if (!isCommentsOpen) comments.retry()
          setCommentsOpen(!isCommentsOpen)
        }}>
        <FeedIcon name="comment" />{t('postComments.title')}
      </button>
    </div>
    {status === 'error' && <p className="post-interaction-error" role="alert">{t('postReactions.error')}</p>}
    {isCommentsOpen && <PostCommentsPanel panelId={panelId} comments={comments} />}
  </article>
}
