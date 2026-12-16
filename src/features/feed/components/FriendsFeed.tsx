import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PersonalPostCard } from '../../posts'
import { useFriendsFeed } from '../hooks/useFriendsFeed'
import { FeedIcon } from './FeedIcon'

export function FriendsFeed() {
  const { t } = useTranslation('home')
  const { state, refresh, loadMore, more } = useFriendsFeed()
  return <section aria-labelledby="friends-feed-title">
    <div className="feed-section-title feed-list-title">
      <h2 id="friends-feed-title">{t('friendsPosts')}</h2>
      <span className="feed-line" />
      <button className="feed-refresh" type="button" disabled={state.status === 'loading'} onClick={refresh}>
        <FeedIcon name="refresh" />{t('friendFeed.refresh')}
      </button>
    </div>
    {state.status === 'loading' && <p className="feed-card feed-empty" role="status">{t('friendFeed.loading')}</p>}
    {state.status === 'error' && <p className="feed-card feed-empty" role="alert">{t('friendFeed.error')}</p>}
    {state.status === 'ready' && <>
      {state.page.items.length === 0 && !state.page.nextCursor && <div className="feed-card feed-empty">
        <FeedIcon name="friends" /><h3>{t('friendFeed.empty')}</h3>
        <p>{t('feedHint')}</p>
        <Link className="feed-primary" to="/friends">{t('manageFriends')} <FeedIcon name="arrow" /></Link>
      </div>}
      {state.page.items.map(post => <PersonalPostCard key={post.id} post={post} linkAuthor />)}
      {more === 'error' && <p role="alert">{t('friendFeed.moreError')}</p>}
      {state.page.nextCursor && <button className="feed-primary feed-more" type="button" disabled={more === 'loading'} onClick={() => void loadMore()}>
        {t(more === 'loading' ? 'friendFeed.loading' : more === 'error' ? 'friendFeed.retry' : 'friendFeed.more')}
      </button>}
      {state.page.items.length > 0 && !state.page.hasMore && !state.page.nextCursor &&
        <p className="feed-ending"><FeedIcon name="leaf" />{t('caughtUp')}</p>}
    </>}
  </section>
}
