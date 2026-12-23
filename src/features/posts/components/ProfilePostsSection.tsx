import { useTranslation } from 'react-i18next'
import { useProfilePosts } from '../hooks/useProfilePosts'
import type { PersonalPost } from '../api/posts.api'
import { PersonalPostComposer } from './PersonalPostComposer'
import { PersonalPostCard } from './PersonalPostCard'
import '../../feed/feed.css'

type PublishProps = { onPublish?: (post: PersonalPost) => void }

export function OwnPostsSection({ onPublish }: PublishProps) {
  return <ProfilePostsSection onPublish={onPublish} />
}

export function PublicPostsSection({ authorId }: { authorId: string }) {
  return <ProfilePostsSection key={authorId} authorId={authorId} />
}

function ProfilePostsSection({ authorId, onPublish }: { authorId?: string } & PublishProps) {
  const { t } = useTranslation('social')
  const { posts, status, cursor, moreStatus, retry, add, loadMore } = useProfilePosts(authorId)
  const titleId = authorId ? 'public-posts-title' : 'own-posts-title'

  return <section className="social-stack profile-posts" aria-labelledby={titleId}>
    <h2 id={titleId}>{t(authorId ? 'publicPosts.title' : 'profile.posts')}</h2>
    {!authorId && <PersonalPostComposer onPublish={post => { add(post); onPublish?.(post) }} />}
    {status === 'loading' && <p role="status">{t('ownPosts.loading')}</p>}
    {status === 'error' && <>
      <p role="alert">{t('ownPosts.loadError')}</p>
      <button type="button" className="feed-primary" onClick={retry}>{t('personalProfile.retry')}</button>
    </>}
    {status === 'ready' && posts.length === 0 && <p>{t(authorId ? 'publicPosts.empty' : 'ownPosts.empty')}</p>}
    {posts.map(post => <PersonalPostCard key={post.id} post={post} />)}
    {moreStatus === 'error' && <p role="alert">{t('ownPosts.loadError')}</p>}
    {cursor && <button type="button" className="feed-primary" disabled={moreStatus === 'loading'} onClick={() => void loadMore()}>
      {t(moreStatus === 'loading' ? 'ownPosts.loading' : 'ownPosts.more')}
    </button>}
  </section>
}
