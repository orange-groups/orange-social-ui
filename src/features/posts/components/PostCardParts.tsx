import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import type { WriteFailure } from '../../../lib/api-client'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { SaveButton } from '../../saved/SaveButton'
import type { PersonalPost, PostReaction } from '../api/posts.api'
import { REACTION_EMOJI } from '../reactions'
import { PostOptions } from './PostOptions'

const PRIVACY_ICONS = { public: 'globe', friends: 'friends', only_me: 'lock' } as const

export function PostHeader({
  post,
  linkAuthor = false,
  initialSaved,
  onUnsave,
  onHideRecommendation,
  isHidingRecommendation,
}: {
  post: PersonalPost
  linkAuthor?: boolean
  initialSaved?: boolean
  onUnsave?: (id: string) => void
  onHideRecommendation?: () => void
  isHidingRecommendation?: boolean
}) {
  const { t, i18n } = useTranslation('social')
  const { user } = useSession()
  const path = `/posts/${encodeURIComponent(post.id)}`
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })

  return <header className="feed-person">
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
    {user && (post.permissions.canEdit || post.permissions.canDelete || onHideRecommendation) &&
      <PostOptions post={post} onHideRecommendation={onHideRecommendation} isHidingRecommendation={isHidingRecommendation} />}
  </header>
}

export function PostStats({ reaction, reactionCount, commentCount }: {
  reaction: PostReaction | null
  reactionCount: number
  commentCount: number
}) {
  const { t } = useTranslation(['social', 'home'])
  return <div className="feed-post-stats">
    <span>
      {reactionCount > 0 && <span className="feed-heart-dot" data-reaction={reaction ?? 'default'} aria-hidden="true">
        {reaction ? REACTION_EMOJI[reaction] : <FeedIcon name="heart" />}
      </span>}
      {t('friendFeed.reactions', { ns: 'home', count: reactionCount })}
    </span>
    <span>{t('comments', { ns: 'home', count: commentCount })}</span>
  </div>
}

export function PostReactionFeedback({ status }: { status: 'idle' | 'saving' | WriteFailure }) {
  const { t } = useTranslation('social')
  return <>
    {status === 'error' && <p className="post-interaction-error" role="alert">{t('postReactions.error')}</p>}
    {typeof status === 'object' && <RateLimitNotice {...status} />}
  </>
}
