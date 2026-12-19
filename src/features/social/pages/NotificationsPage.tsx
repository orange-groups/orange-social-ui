import { useTranslation } from 'react-i18next'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { NotificationsInbox, useNotifications } from '../../notifications'
import { SocialLayout } from '../components/SocialLayout'

export function NotificationsPage() {
  const { t } = useTranslation(['social', 'activity'])
  const { unreadCount } = useNotifications()
  const baseTitle = t('notifications.title')
  const pageTitle = unreadCount && unreadCount > 0
    ? t('notifications.pageTitleUnread', { ns: 'activity', count: unreadCount, title: baseTitle })
    : baseTitle
  usePageTitle(pageTitle)

  return <SocialLayout title={baseTitle}>
    <NotificationsInbox />
  </SocialLayout>
}
