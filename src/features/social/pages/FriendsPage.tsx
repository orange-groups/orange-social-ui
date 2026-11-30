import { useTranslation } from 'react-i18next'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { FriendsListSection } from '../../friends'
import { SocialLayout } from '../components/SocialLayout'

export function FriendsPage() {
  const { t } = useTranslation('social')
  usePageTitle(t('friends.title'))

  return <SocialLayout title={t('friends.title')}>
    <div className="social-stack">
      <FriendsListSection kind="incoming" />
      <FriendsListSection kind="outgoing" />
      <FriendsListSection kind="friends" />
    </div>
  </SocialLayout>
}
