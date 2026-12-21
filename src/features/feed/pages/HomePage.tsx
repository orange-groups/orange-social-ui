import { useTranslation } from 'react-i18next'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { useSession } from '../../auth'
import { StoryStrip } from '../../stories'
import { FriendsFeed } from '../components/FriendsFeed'
import { GuestFeed } from '../components/GuestFeed'
import '../feed.css'

export function HomePage() {
  const { t } = useTranslation('home')
  const { user } = useSession()
  const pageTitle = t('title')
  usePageTitle(pageTitle)
  if (!user) return <GuestFeed />
  return <>
    <h1 className="sr-only">{pageTitle}</h1>
    <StoryStrip />
    <FriendsFeed />
  </>
}
