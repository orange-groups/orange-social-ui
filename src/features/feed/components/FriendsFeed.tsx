import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { PersonalPostCard, PersonalPostComposer } from '../../posts'
import type { PersonalPost } from '../../posts'
import { hideRecommendation } from '../api/feed.api'
import { useFeedPage } from '../hooks/useFeedPage'
import { FeedPagination } from './FeedPagination'

export function FriendsFeed() {
  const { t } = useTranslation('social')
  const [mode, setMode] = useState<'friends' | 'recommended'>('recommended')
  const recommended = useFeedPage('recommended', mode === 'recommended')
  const friends = useFeedPage('friends', mode === 'friends')
  const scroll = useRef({ friends: 0, recommended: 0 })
  return <section aria-label={t('recommended.title')}>
    <PersonalPostComposer showProfileLink onPublish={post => {
      recommended.addPublished(post)
      setMode('recommended')
    }} />
    <div className="post-interaction-actions feed-modes" role="group" aria-label={t('recommended.mode')}>
      {(['friends', 'recommended'] as const).map(value => <button className="feature-control" type="button" aria-pressed={mode === value} key={value} onClick={() => {
        scroll.current[mode] = window.scrollY; setMode(value)
        requestAnimationFrame(() => window.scrollTo({ top: scroll.current[value], behavior: 'instant' }))
      }}>{t(`recommended.${value}`)}</button>)}
    </div>
    <FeedPanel mode="friends" feed={friends} hidden={mode !== 'friends'} />
    <FeedPanel mode="recommended" feed={recommended} hidden={mode !== 'recommended'} />
  </section>
}
function FeedPanel({ mode, hidden, feed }: {
  mode: 'friends' | 'recommended'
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
  return <div hidden={hidden}>
    <div className="feed-section-title feed-list-title"><h2>{t(`recommended.${mode}`, { ns: 'social' })}</h2><button type="button" className="feature-control feed-primary" disabled={feed.isLoading} onClick={feed.refresh}>{t('friendFeed.refresh')}</button></div>
    {feed.newPosts && <button className="feature-control" type="button" onClick={feed.refresh}>{t('recommended.newPosts', { ns: 'social' })}</button>}
    {feed.feedMode === 'fallback' && <p role="status">{t('recommended.fallback', { ns: 'social' })}</p>}
    {feed.isLoading && <p className="feed-card feed-empty" role="status">{t('friendFeed.loading')}</p>}
    {feed.hasError && <p className="feed-card feed-empty" role="alert">{t('friendFeed.error')}</p>}
    {!feed.isLoading && !feed.hasError && !feed.items.length && <div className="feed-card feed-empty"><p>{t('recommended.empty', { ns: 'social' })}</p><Link to="/search">{t('manageFriends')}</Link></div>}
    {mode === 'recommended' && hiddenPosts.map(post => <p role="status" key={post.id}>{t('recommended.hidden', { ns: 'social' })} <button className="feature-control" type="button" disabled={!!pending} onClick={() => void hide(post, false)}>{t('recommended.undo', { ns: 'social' })}</button></p>)}
    {error && <p role="alert">{t('recommended.hideError', { ns: 'social' })}</p>}
    {feed.items.map(post => <div key={post.id}><PersonalPostCard post={post} linkAuthor />{mode === 'recommended' && <button className="feature-control" type="button" disabled={!!pending} onClick={() => void hide(post, true)}>{t('recommended.hide', { ns: 'social' })}</button>}</div>)}
    {feed.more === 'expired' && <p role="alert">{t('recommended.expired', { ns: 'social' })} <button className="feature-control" type="button" onClick={feed.refresh}>{t('friendFeed.refresh')}</button></p>}
    {!hidden && feed.cursor && feed.more !== 'expired' &&
      <FeedPagination cursor={feed.cursor} status={feed.more} loadMore={feed.loadMore} />}
  </div>
}
