import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { useHomeFeed } from '../../feed/home-feed-context'
import { OwnPostsSection } from '../../posts'
import { ProfileShareLink } from '../components/ProfileShareLink'
import { SocialLayout } from '../components/SocialLayout'
import { usePersonalProfile } from '../hooks/usePersonalProfile'
import { useUpdateAvatar } from '../hooks/useUpdateAvatar'
import '../profile.css'

export function ProfilePage() {
  const { t } = useTranslation('social')
  const { primary } = useHomeFeed()
  usePageTitle(t('profile.title'))
  const {
    state: personalProfile,
    retry: retryPersonalProfile,
    coverStatus,
    canUpdateCover,
    saveCover,
    deleteCover,
  } = usePersonalProfile()
  const { user, status, handleAvatar } = useUpdateAvatar()

  const profile = personalProfile.status === 'loaded' ? personalProfile.profile : null
  const coverUrl = profile?.coverUrl ?? null
  const displayName = profile?.fullName ?? user?.fullName ?? t('profile.title')
  const isAvatarDisabled = status === 'uploading' || !user
  const isCoverDisabled = coverStatus === 'uploading' || !canUpdateCover
  const hasHeroStatus = status !== 'idle' || coverStatus !== 'idle'
    || personalProfile.status === 'loading' || personalProfile.status === 'error'

  return <SocialLayout title={t('profile.title')}>
    <div className="social-stack">
      <section className="social-card profile-hero">
        <div className="profile-cover">
          {coverUrl && <img className="profile-cover-img" src={coverUrl} alt="" />}
          <div className="profile-cover-actions">
            <label className="profile-cover-action" data-disabled={isCoverDisabled || undefined}>
              <FeedIcon name="photo" />
              <span>{t('profile.changeCover')}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={isCoverDisabled}
                onChange={event => {
                  const file = event.currentTarget.files?.[0]
                  event.currentTarget.value = ''
                  void saveCover(file)
                }}
              />
            </label>
            {coverUrl && <button
              type="button"
              className="profile-cover-action profile-cover-remove"
              aria-label={t('media.deleteCover')}
              title={t('media.deleteCover')}
              disabled={isCoverDisabled}
              onClick={() => { if (window.confirm(t('media.confirmRemove'))) void deleteCover() }}
            >
              <FeedIcon name="trash" />
            </button>}
          </div>
        </div>

        <div className="profile-header-body">
          <div className="profile-top-row">
            {user && <div className="profile-avatar">
              <MemberAvatar user={user} />
              <label className="profile-btn profile-upload-btn" title={t('profile.changeAvatar')} data-disabled={isAvatarDisabled || undefined}>
                <FeedIcon name="photo" />
                <span className="sr-only">{t('profile.changeAvatar')}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={isAvatarDisabled}
                  onChange={event => {
                    const file = event.currentTarget.files?.[0]
                    event.currentTarget.value = ''
                    void handleAvatar(file)
                  }} />
              </label>
            </div>}

            <div className="profile-actions profile-top-actions">
              {user && <ProfileShareLink key={user.id} userId={user.id} />}
            </div>
          </div>

          <div className="profile-identity-block">
            <div className="profile-name-row">
              <h2>{displayName}</h2>
              {user?.isEmailVerified && <span className="profile-verified-badge" title={t('auth.verified')}>
                <FeedIcon name="check" />
                <span>{t('settings.emailSection.statusVerified')}</span>
              </span>}
            </div>
            {profile && <p className="profile-handle">@{profile.username}</p>}
          </div>

          {profile?.bio && <p className="profile-bio">{profile.bio}</p>}

          {profile && <div className="profile-stats">
            <span className="profile-stat">
              <strong>{profile.followerCount}</strong>
              <span>{t('profile.followersLabel')}</span>
            </span>
            <Link className="profile-stat profile-stat-link" to="/friends?view=following">
              <strong>{profile.followingCount}</strong>
              <span>{t('profile.followingLabel')}</span>
            </Link>
          </div>}

          {user && !user.isEmailVerified && <Link to="/settings?tab=email" className="profile-verify-banner">
            <FeedIcon name="mail" />
            <span>{t('profile.verifyEmailPrompt')}</span>
            <FeedIcon name="arrow" />
          </Link>}

          {hasHeroStatus && <div className="profile-status-stack">
            {status !== 'idle' && <p className="profile-feedback" role={status === 'invalid' || status === 'error' ? 'alert' : 'status'}>
              {t(`profile.avatarStatus.${status}`)}
            </p>}
            {coverStatus !== 'idle' && <p className="profile-feedback" role={coverStatus === 'invalid' || coverStatus === 'error' ? 'alert' : 'status'}>
              {t(`profile.coverStatus.${coverStatus}`)}
            </p>}
            {personalProfile.status === 'loading' && <p className="profile-feedback" role="status">
              {t('personalProfile.loading')}
            </p>}
            {personalProfile.status === 'error' && <div className="profile-feedback profile-inline-error" role="alert">
              <span>{t('personalProfile.error')}</span>
              <button type="button" className="profile-btn" onClick={retryPersonalProfile}>{t('personalProfile.retry')}</button>
            </div>}
          </div>}
        </div>
      </section>

      {user && <OwnPostsSection key={user.id} onPublish={primary.addPublished} />}
    </div>
  </SocialLayout>
}
