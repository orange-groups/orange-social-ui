import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'

export function PersonalProfileDetails() {
  const { t } = useTranslation('social')
  const { user } = useSession()
  if (!user) return null
  return <>
    <dl className="profile-details-list">
      <div><dt>{t('personalProfile.username')}</dt><dd>@{user.username}</dd></div>
      <div><dt>{t('profile.email')}</dt><dd>{user.email || t('personalProfile.notProvided')}</dd></div>
    </dl>
    <p className="profile-private-note">{t('profile.privateHint')}</p>
  </>
}
