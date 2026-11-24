import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { PersonalPost } from '../api/posts.api'

export function PersonalPostCard({ post, linkAuthor = false, showCounts = false }: {
  post: PersonalPost
  linkAuthor?: boolean
  showCounts?: boolean
}) {
  const { t, i18n } = useTranslation(['social', 'home'])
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
    {showCounts && <div className="feed-post-stats">
      <span>{t('friendFeed.reactions', { ns: 'home', count: post.reactionCount })}</span>
      <span>{t('comments', { ns: 'home', count: post.commentCount })}</span>
    </div>}
  </article>
}
