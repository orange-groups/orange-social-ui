import { ProtectedMedia } from '../../media/ProtectedMedia'
import { SaveButton } from '../../saved/SaveButton'
import { useSession } from '../../auth'
import { usePostManagement } from '../hooks/usePostManagement'
import { usePostSnapshot } from '../post-state'
import { PostEditor } from './PostEditor'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { PersonalPost } from '../api/posts.api'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { usePostReaction } from '../hooks/usePostReaction'
import { usePostComments } from '../hooks/usePostComments'
import { PostCommentsPanel } from './PostCommentsPanel'
import './post-interactions.css'

export function PersonalPostCard(props: { post: PersonalPost; linkAuthor?: boolean; initialCommentsOpen?: boolean }) {
  const post = usePostSnapshot(props.post)
  const { t } = useTranslation('social')
  return post ? <PostCardBody {...props} post={post} /> : <p className="feed-card feed-empty" role="status">{t('postComments.notFound')}</p>
}

function PostCardBody({ post, linkAuthor = false, initialCommentsOpen = false }: {
  post: PersonalPost
  linkAuthor?: boolean
  initialCommentsOpen?: boolean
}) {
  const { user } = useSession()
  const management = usePostManagement(post)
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
    {post.author.id === user?.id && <div className="post-interaction-actions">
      <button type="button" disabled={management.status === 'saving' || management.status === 'loading'} onClick={() => void management.open()}>{t('postManage.edit')}</button>
      <button type="button" disabled={management.status === 'saving'} onClick={() => { if (window.confirm(t('postManage.confirmDelete'))) void management.remove() }}>{t('postManage.delete')}</button>
    </div>}
    {management.status === 'loading' && <p role="status">{t('personalProfile.loading')}</p>}
    {!management.editor && management.status === 'error' && <p role="alert">{t('postManage.error')}</p>}
    {management.editor && <PostEditor post={management.editor} latest={management.latest} status={management.status} onSave={management.save} onCancel={management.close} />}
    {post.revision > 1 && <small>{t('postManage.edited')}</small>}
    {post.content && <p className="feed-post-copy">{post.content}</p>}
    {post.media.length > 0 && <div className="feed-media-grid">{post.media.map((media, index) => media.url.startsWith('/media/')
      ? <ProtectedMedia key={media.id} url={media.url} type={media.type} alt={media.type === 'image' ? t('ownPosts.image', { number: index + 1 }) : t('ownPosts.video')} />
      : post.privacy === 'public' ? media.type === 'image'
        ? <img key={media.id} src={media.url} alt={t('ownPosts.image', { number: index + 1 })} loading="lazy" />
        : <video key={media.id} src={media.url} controls preload="metadata" aria-label={t('ownPosts.video')} />
      : <p key={media.id} role="status">{t('media.loadError')}</p>)}</div>}
    <div className="feed-post-stats">
      <span>{t('friendFeed.reactions', { ns: 'home', count: reactionCount })}</span>
      <span>{t('comments', { ns: 'home', count: comments.commentCount })}</span>
    </div>
    <div className="post-interaction-actions">
      <SaveButton postId={post.id} />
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
