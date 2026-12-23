import { useTranslation } from 'react-i18next'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { useSession } from '../../auth'
import { RelationshipRefresh } from '../../friends'
import { FriendsFeed } from '../components/FriendsFeed'
import { GuestFeed } from '../components/GuestFeed'
import { useFeedScroll } from '../hooks/useFeedScroll'
import '../feed.css'

export function HomePage() {
  const { t } = useTranslation('home')
  const { user } = useSession()
  const pageTitle = t('title')
  usePageTitle(pageTitle)
  useFeedScroll()
  if (!user) return <GuestFeed />
  return <RelationshipRefresh value="changes">
    <h1 className="sr-only">{pageTitle}</h1>
    <FriendsFeed />
  </RelationshipRefresh>
}
