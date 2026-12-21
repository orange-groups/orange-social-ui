import { useTranslation } from 'react-i18next'
import { usePagedResource } from '../../../hooks/usePagedResource'
import { getPublicPosts, PersonalPostCard } from '../../posts'
import { FeedPagination } from './FeedPagination'

export function GuestFeed() {
  const { t } = useTranslation(['home', 'social'])
  const feed = usePagedResource('public', getPublicPosts)
  return <>
    <div className="feed-heading feed-section-title">
      <h1>{t('publicPosts.title', { ns: 'social' })}</h1>
      <button type="button" className="feature-control" disabled={feed.isLoading} onClick={feed.refresh}>
        {t('friendFeed.refresh')}
      </button>
    </div>
    {feed.isLoading && <p className="feed-card feed-empty" role="status">{t('friendFeed.loading')}</p>}
    {feed.hasError && <p className="feed-card feed-empty" role="alert">{t('friendFeed.error')}</p>}
    {!feed.isLoading && !feed.hasError && !feed.items.length &&
      <p className="feed-card feed-empty">{t('publicPosts.empty', { ns: 'social' })}</p>}
    {feed.items.map(post => <PersonalPostCard key={post.id} post={post} linkAuthor />)}
    {feed.cursor && <FeedPagination cursor={feed.cursor} status={feed.more} loadMore={feed.loadMore} />}
  </>
}
