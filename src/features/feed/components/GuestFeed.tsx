import { useTranslation } from 'react-i18next'
import { PersonalPostCard } from '../../posts'
import { useHomeFeed } from '../home-feed-context'
import { FeedPagination } from './FeedPagination'

export function GuestFeed() {
  const { t } = useTranslation(['home', 'social'])
  const { primary: feed } = useHomeFeed()
  return <div data-feed-panel="public">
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
    {feed.cursor && feed.more !== 'expired' && <FeedPagination cursor={feed.cursor} status={feed.more} loadMore={feed.loadMore} />}
  </div>
}
