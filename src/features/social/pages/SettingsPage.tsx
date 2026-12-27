import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { useSession } from '../../auth'
import { ChatDevices } from '../../chat'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { ChangePasswordCard } from '../components/ChangePasswordCard'
import { EmailVerificationCard } from '../components/EmailVerificationCard'
import { PersonalProfileForm } from '../components/PersonalProfileForm'
import { usePersonalProfile } from '../hooks/usePersonalProfile'
import { useUpdateAvatar } from '../hooks/useUpdateAvatar'
import '../social.css'
import '../profile.css'
import '../settings.css'

type SettingsTab = 'profile' | 'security' | 'email'

const tabs = [
  { id: 'profile', icon: 'profile', labelKey: 'settings.tabs.profile' },
  { id: 'security', icon: 'shield', labelKey: 'settings.tabs.security' },
  { id: 'email', icon: 'mail', labelKey: 'settings.tabs.email' },
] as const

export function SettingsPage() {
  const { t } = useTranslation('social')
  const { user } = useSession()
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('tab')
  const activeTab: SettingsTab = rawTab === 'security' || rawTab === 'email' ? rawTab : 'profile'
  usePageTitle(t('settings.title'))

  const {
    state: personalProfile,
    retry: retryPersonalProfile,
    save: savePersonalProfile,
    coverStatus,
    canUpdateCover,
    saveCover,
    deleteCover,
  } = usePersonalProfile()
  const { status: avatarStatus, handleAvatar, deleteAvatar } = useUpdateAvatar()

  const profile = personalProfile.status === 'loaded' ? personalProfile.profile : null
  const coverUrl = profile?.coverUrl ?? null
  const isAvatarDisabled = avatarStatus === 'uploading' || !user
  const isCoverDisabled = coverStatus === 'uploading' || !canUpdateCover

  function selectTab(next: SettingsTab) {
    setParams(next === 'profile' ? {} : { tab: next }, { replace: true })
  }

  return <div className="settings-page">
    <header className="settings-header">
      <h1>{t('settings.title')}</h1>
      <p>{t('settings.description')}</p>
    </header>

    <div className="settings-shell">
      <nav className="settings-nav" aria-label={t('settings.tabsLabel')}>
        {tabs.map(item => {
          const isActive = activeTab === item.id
          const showDot = item.id === 'email' && user && !user.isEmailVerified
          return <button
            key={item.id}
            type="button"
            className="settings-nav-btn"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => selectTab(item.id)}
          >
            <FeedIcon name={item.icon} />
            <span>{t(item.labelKey)}</span>
            {showDot && <span className="settings-nav-dot" aria-hidden="true" />}
          </button>
        })}
      </nav>

      <div className="settings-content">
        {activeTab === 'profile' && <>
          <section className="social-card settings-card">
            <header className="settings-card-header">
              <h2>{t('settings.profileSection.mediaTitle')}</h2>
              <p>{t('settings.profileSection.mediaDescription')}</p>
            </header>

            <div className="settings-media-row">
              <div className="settings-media-preview">
                {user && <MemberAvatar user={user} />}
              </div>
              <div className="settings-media-controls">
                <div className="settings-media-group">
                  <label className="profile-btn" data-disabled={isAvatarDisabled || undefined}>
                    <FeedIcon name="photo" />
                    <span>{t('profile.changeAvatar')}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={isAvatarDisabled}
                      onChange={event => {
                        const file = event.currentTarget.files?.[0]
                        event.currentTarget.value = ''
                        void handleAvatar(file)
                      }}
                    />
                  </label>
                  {user?.avatarUrl && <button
                    type="button"
                    className="profile-btn settings-danger-btn"
                    disabled={isAvatarDisabled}
                    onClick={() => { if (window.confirm(t('media.confirmRemove'))) void deleteAvatar() }}
                  >
                    <FeedIcon name="trash" />
                    <span>{t('media.deleteAvatar')}</span>
                  </button>}
                </div>

                <div className="settings-media-group">
                  <label className="profile-btn" data-disabled={isCoverDisabled || undefined}>
                    <FeedIcon name="photo" />
                    <span>{t('profile.changeCover')}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={isCoverDisabled}
                      onChange={event => {
                        const file = event.currentTarget.files?.[0]
                        event.currentTarget.value = ''
                        void saveCover(file)
                      }}
                    />
                  </label>
                  {coverUrl && <button
                    type="button"
                    className="profile-btn settings-danger-btn"
                    disabled={isCoverDisabled}
                    onClick={() => { if (window.confirm(t('media.confirmRemove'))) void deleteCover() }}
                  >
                    <FeedIcon name="trash" />
                    <span>{t('media.deleteCover')}</span>
                  </button>}
                </div>
              </div>
            </div>

            {(avatarStatus !== 'idle' || coverStatus !== 'idle') && <div className="profile-status-stack">
              {avatarStatus !== 'idle' && <p className="profile-feedback" role={avatarStatus === 'invalid' || avatarStatus === 'error' ? 'alert' : 'status'}>
                {t(`profile.avatarStatus.${avatarStatus}`)}
              </p>}
              {coverStatus !== 'idle' && <p className="profile-feedback" role={coverStatus === 'invalid' || coverStatus === 'error' ? 'alert' : 'status'}>
                {t(`profile.coverStatus.${coverStatus}`)}
              </p>}
            </div>}
          </section>

          <section className="social-card settings-card">
            <header className="settings-card-header">
              <h2>{t('settings.profileSection.title')}</h2>
              <p>{t('settings.profileSection.description')}</p>
            </header>

            {personalProfile.status === 'loading' && <p className="profile-feedback" role="status">
              {t('personalProfile.loading')}
            </p>}
            {personalProfile.status === 'error' && <div className="profile-feedback profile-inline-error" role="alert">
              <span>{t('personalProfile.error')}</span>
              <button type="button" className="profile-btn" onClick={retryPersonalProfile}>{t('personalProfile.retry')}</button>
            </div>}
            {profile && <PersonalProfileForm key={profile.id} profile={profile} onSave={savePersonalProfile} />}
          </section>
        </>}

        {activeTab === 'security' && <>
          <section className="social-card settings-card">
            <header className="settings-card-header">
              <h2>{t('settings.securitySection.title')}</h2>
              <p>{t('settings.securitySection.description')}</p>
            </header>
            <ChangePasswordCard />
          </section>
          {user && import.meta.env.VITE_CHAT_DEVICE_PILOT === 'true' && <ChatDevices key={user.id} userId={user.id} />}

          <section className="social-card settings-card settings-card-row">
            <div>
              <h2>{t('settings.securitySection.blockedTitle')}</h2>
              <p>{t('settings.securitySection.blockedDescription')}</p>
            </div>
            <Link to="/friends?view=blocked" className="profile-btn">
              {t('settings.securitySection.manageBlocked')}
            </Link>
          </section>
        </>}

        {activeTab === 'email' && user && <section className="social-card settings-card">
          <header className="settings-card-header">
            <h2>{t('settings.emailSection.title')}</h2>
            <p>{t('settings.emailSection.description')}</p>
          </header>
          <EmailVerificationCard
            key={user.id}
            userId={user.id}
            email={user.email}
            isEmailVerified={user.isEmailVerified}
          />
        </section>}
      </div>
    </div>
  </div>
}
