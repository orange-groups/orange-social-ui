import { useTranslation } from 'react-i18next'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { StoryStrip } from '../../stories/StoryStrip'
import { FriendsFeed } from '../components/FriendsFeed'
import { PersonalPostComposer } from '../../posts'
import '../feed.css'

export function HomePage() {
  const { t } = useTranslation('home')
  const pageTitle = t('title')
  usePageTitle(pageTitle)
  return <>
    <h1 className="sr-only">{pageTitle}</h1>
    <>
      <StoryStrip />
      <PersonalPostComposer showProfileLink />
      <FriendsFeed />
    </>
  </>
}
