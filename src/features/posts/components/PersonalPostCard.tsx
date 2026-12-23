import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import { useSession } from '../../auth'
import type { PersonalPost } from '../api/posts.api'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { FeedPostActions } from '../../feed/components/FeedPostActions'
import { usePostReaction } from '../hooks/usePostReaction'
import { usePostComments } from '../hooks/usePostComments'
import { SaveButton } from '../../saved/SaveButton'
import { usePostSnapshot } from '../post-state'
import { PostCommentsPanel } from './PostCommentsPanel'
import { PostOptions } from './PostOptions'
import { PostMedia } from './PostMedia'
import './post-interactions.css'

const PRIVACY_ICONS = { public: 'globe', friends: 'friends', only_me: 'lock' } as const

type PostCardProps = {
  post: PersonalPost
  linkAuthor?: boolean
  initialCommentsOpen?: boolean
  initialSaved?: boolean
  onUnsave?: (id: string) => void
}

export function PersonalPostCard(props: PostCardProps) {
  const post = usePostSnapshot(props.post)
  const { t } = useTranslation('social')
  return post ? <PostCardBody {...props} post={post} /> : <p className="feed-card feed-empty" role="status">{t('postComments.notFound')}</p>
}

function PostCardBody({ post, linkAuthor = false, initialCommentsOpen = false, initialSaved, onUnsave }: PostCardProps) {
  const { t, i18n } = useTranslation(['social', 'home'])
  const { user } = useSession()
  const navigate = useNavigate()
  const { reaction, reactionCount, status, react } = usePostReaction(post)
  const path = `/posts/${encodeURIComponent(post.id)}`
  const [isCommentsOpen, setCommentsOpen] = useState(Boolean(user) && initialCommentsOpen)
  const panelId = useId()
  const comments = usePostComments(post, isCommentsOpen)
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
          {post.revision > 1 && <span>{t('postOptions.edited')}</span>}
          <span className="post-privacy">
            <FeedIcon name={PRIVACY_ICONS[post.privacy]} />
            {t(`ownPosts.${post.privacy}`)}
          </span>
        </small>
      </div>
      {user && <SaveButton postId={post.id} initialSaved={initialSaved} onUnsave={onUnsave} icon />}
      {user && (post.permissions.canEdit || post.permissions.canDelete) && <PostOptions post={post} />}
    </header>
    {post.content && <p className="feed-post-copy">{post.content}</p>}
    <PostMedia media={post.media} privacy={post.privacy} />
    <div className="feed-post-stats">
      <span>
        {reactionCount > 0 && <span className="feed-heart-dot"><FeedIcon name={reaction === 'like' ? 'like' : 'heart'} /></span>}
        {t('friendFeed.reactions', { ns: 'home', count: reactionCount })}
      </span>
      <span>{t('comments', { ns: 'home', count: comments.commentCount })}</span>
    </div>
    <FeedPostActions reaction={reaction} isReacting={status === 'saving'} onReact={react}
      onRequireLogin={user ? undefined : () => navigate('/login', { state: { from: path } })}
      shareData={post.privacy === 'only_me' ? undefined : { url: new URL(path, window.location.origin).href }}
      commentsId={panelId} isCommentsOpen={isCommentsOpen} isSending={comments.sendStatus === 'sending'}
      onToggleComments={() => {
        if (!isCommentsOpen) comments.retry()
        setCommentsOpen(!isCommentsOpen)
      }} />
    {status === 'error' && <p className="post-interaction-error" role="alert">{t('postReactions.error')}</p>}
    {typeof status === 'object' && <RateLimitNotice {...status} />}
    {isCommentsOpen && <PostCommentsPanel panelId={panelId} comments={comments} />}
  </article>
}
