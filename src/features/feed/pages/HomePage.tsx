import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { FriendsFeed } from '../components/FriendsFeed'
import { SavedPostsView } from '../components/SavedPostsView'
import { PersonalPostComposer } from '../../posts'
import { StoryStrip } from '../../stories'
import '../feed.css'

export function HomePage() {
  const { t } = useTranslation('home')
  const location = useLocation()
  const saved = location.pathname === '/saved'
  const initialQuery = new URLSearchParams(location.search).get('q') ?? ''
  const pageTitle = t(saved ? 'saved' : 'title')
  usePageTitle(pageTitle)
  return <>
    <h1 className="sr-only">{pageTitle}</h1>
    {saved ? <SavedPostsView key={initialQuery} initialQuery={initialQuery} /> : <>
      <StoryStrip />
      <PersonalPostComposer showProfileLink />
      <FriendsFeed />
    </>}
  </>
}
