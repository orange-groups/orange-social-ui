import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { PersonalPostCard, PersonalPostComposer } from '../../posts'
import type { PersonalPost } from '../../posts'
import { hideRecommendation } from '../api/feed.api'
import { useHomeFeed } from '../home-feed-context'
import type { useFeedPage, FeedMode } from '../hooks/useFeedPage'
import { FeedPagination } from './FeedPagination'
import { FeedIcon } from './FeedIcon'

export function FriendsFeed() {
  const { t } = useTranslation(['social', 'home'])
  const { mode, setMode, primary: recommended, friends, following, resetRecommendedPosition } = useHomeFeed()
  const feeds = { friends, recommended, following }
  const refreshLabel = t('friendFeed.refresh', { ns: 'home' })
  const [visited, setVisited] = useState<FeedMode[]>([mode])
  function select(next: FeedMode) {
    if (!visited.includes(next)) setVisited([...visited, next])
    setMode(next)
  }
  return <section className="home-feed" aria-label={t('recommended.title')}>
    <PersonalPostComposer showProfileLink onPublish={post => {
      recommended.addPublished(post)
      resetRecommendedPosition()
      select('recommended')
    }} />
    <div className="feed-toolbar">
      <div className="feed-modes" role="group" aria-label={t('recommended.mode')}>
        {(['friends', 'recommended', 'following'] as const).map(value =>
          <button type="button" aria-pressed={mode === value} key={value} onClick={() => select(value)}>
            {t(`recommended.${value}`)}
          </button>)}
      </div>
      <button type="button" className="feed-refresh" aria-label={refreshLabel} title={refreshLabel}
        disabled={feeds[mode].isLoading} onClick={feeds[mode].refresh}>
        <FeedIcon name="refresh" />
      </button>
    </div>
    {visited.map(value => <FeedPanel key={value} mode={value} feed={feeds[value]} hidden={mode !== value} />)}
  </section>
}
function FeedPanel({ mode, hidden, feed }: {
  mode: FeedMode
  hidden: boolean
  feed: ReturnType<typeof useFeedPage>
}) {
  const { t } = useTranslation(['home', 'social']), begin = useAccountRequest()
  const [hiddenPosts, setHiddenPosts] = useState<PersonalPost[]>([]), [pending, setPending] = useState<string>(), [error, setError] = useState(false)
  const lock = useRef(false)
  async function hide(post: PersonalPost, hidden: boolean) {
    if (lock.current) return
    const request = begin(); lock.current = true; setPending(post.id); setError(false)
    try {
      await hideRecommendation(post.id, hidden, request.signal)
      if (!request.isCurrent()) return
      if (hidden) { setHiddenPosts(items => [post, ...items]); feed.updateItems(items => items.filter(item => item.id !== post.id)) }
      else { setHiddenPosts(items => items.filter(item => item.id !== post.id)); /* A new session rechecks privacy and the restored ranking. */ feed.refresh() }
    } catch { if (request.isCurrent()) setError(true) }
    finally { if (request.isCurrent()) { lock.current = false; setPending(undefined) }; request.finish() }
  }
  return <div data-feed-panel={mode} hidden={hidden}>
    <h2 className="sr-only">{t(`recommended.${mode}`, { ns: 'social' })}</h2>
    {feed.feedMode === 'fallback' && <p role="status">{t('recommended.fallback', { ns: 'social' })}</p>}
    {feed.newPosts && <button className="feature-control" type="button" onClick={feed.refresh}>{t('recommended.newPosts', { ns: 'social' })}</button>}
    {feed.isLoading && <p className="feed-card feed-empty" role="status">{t('friendFeed.loading')}</p>}
    {feed.hasError && <p className="feed-card feed-empty" role="alert">{t('friendFeed.error')}</p>}
    {!feed.isLoading && !feed.hasError && !feed.items.length && <div className="feed-card feed-empty">
      <p>{t(mode === 'following' ? 'follow.emptyFeed' : 'recommended.empty', { ns: 'social' })}</p>
      <Link to="/search">{mode === 'following' ? t('follow.find', { ns: 'social' }) : t('manageFriends')}</Link>
    </div>}
    {mode === 'recommended' && hiddenPosts.map(post => <p role="status" key={post.id}>{t('recommended.hidden', { ns: 'social' })} <button className="feature-control" type="button" disabled={!!pending} onClick={() => void hide(post, false)}>{t('recommended.undo', { ns: 'social' })}</button></p>)}
    {error && <p role="alert">{t('recommended.hideError', { ns: 'social' })}</p>}
    {feed.items.map(post => <PersonalPostCard key={post.id} post={post} linkAuthor
      onHideRecommendation={mode === 'recommended' ? () => void hide(post, true) : undefined}
      isHidingRecommendation={Boolean(pending)} />)}
    {feed.more === 'expired' && <p role="alert">{t('recommended.expired', { ns: 'social' })} <button className="feature-control" type="button" onClick={feed.refresh}>{t('friendFeed.refresh')}</button></p>}
    {!hidden && feed.cursor && feed.more !== 'expired' &&
      <FeedPagination cursor={feed.cursor} status={feed.more} loadMore={feed.loadMore} />}
  </div>
}
