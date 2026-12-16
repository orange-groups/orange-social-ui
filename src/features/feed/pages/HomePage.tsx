import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { FeedIcon } from '../components/FeedIcon'
import { PostCard } from '../components/PostCard'
import { FriendsFeed } from '../components/FriendsFeed'
import { PersonalPostComposer } from '../../posts'
import { StoryStrip } from '../../stories'
import { useFeedPosts } from '../useFeedPosts'
import '../feed.css'

export function HomePage() {
  const { t } = useTranslation('home')
  const location = useLocation()
  const saved = location.pathname === '/saved'
  const pageTitle = t(saved ? 'saved' : 'title')
  usePageTitle(pageTitle)
  return <>
    <h1 className="sr-only">{pageTitle}</h1>
    {saved ? <SavedPosts search={new URLSearchParams(location.search).get('q') ?? ''} /> : <>
      <StoryStrip />
      <PersonalPostComposer showProfileLink />
      <FriendsFeed />
    </>}
  </>
}

function SavedPosts({ search }: { search: string }) {
  const { t } = useTranslation('home')
  const { posts, update } = useFeedPosts()
  const [notice, setNotice] = useState('')
  const visible = posts.filter(post => !post.deleted && post.saved && `${post.author} ${post.contentKey ? t(post.contentKey) : post.text}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))

  return <>
    <div className="feed-section-title feed-list-title"><h2>{t('saved')}</h2><span className="feed-line" /></div>
    {visible.length === 0 && <div className="feed-card feed-empty"><FeedIcon name="search" /><h2>{t('empty')}</h2><p>{t('emptyHint')}</p></div>}
    {visible.map(post => <PostCard key={post.id} post={post} update={next => { update(next); if (next.deleted) setNotice(t('deleted')) }} />)}
  {notice && <div className="feed-toast" role="status"><span>{notice}</span><button aria-label={t('close')} onClick={() => setNotice('')}><FeedIcon name="close" /></button></div>}</>
}
