import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { useHomeFeed } from '../../feed/home-feed-context'
import { OwnPostsSection } from '../../posts'
import { ChangePasswordCard } from '../components/ChangePasswordCard'
import { PersonalProfileForm } from '../components/PersonalProfileForm'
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
    state: personalProfile, retry: retryPersonalProfile, save: savePersonalProfile,
    coverStatus, canUpdateCover, saveCover, deleteCover,
  } = usePersonalProfile()
  const { user, status, handleAvatar, deleteAvatar } = useUpdateAvatar()
  const [dialog, setDialog] = useState<'edit' | 'password'>()
  const [hasSaved, setHasSaved] = useState(false)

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
        </div>

        <div className="profile-header-body">
          <div className="profile-identity">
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
            <div className="profile-names">
              <h2>{displayName}</h2>
              {profile && <p className="profile-handle">@{profile.username}</p>}
            </div>
          </div>

          {profile?.bio && <p className="profile-bio">{profile.bio}</p>}
          {profile && <ul className="profile-meta">
            <li>{t('follow.followers', { count: profile.followerCount })}</li>
            <li><Link className="social-text-link" to="/friends?view=following">
              {t('follow.following', { count: profile.followingCount })}
            </Link></li>
          </ul>}

          <div className="profile-actions">
            <button type="button" className="feed-primary" aria-haspopup="dialog" disabled={!profile}
              onClick={() => { setHasSaved(false); setDialog('edit') }}>
              {t('profileEditor.edit')}
            </button>
            <button type="button" className="profile-btn" aria-haspopup="dialog" onClick={() => setDialog('password')}>
              {t('profile.password')}
            </button>
            {user && (user.isEmailVerified
              ? <span className="profile-feedback"><FeedIcon name="check" /> {t('auth.verified')}</span>
              : <Link className="profile-btn" to="/verify-email">{t('auth.verifyTitle')}</Link>)}
            {user && <ProfileShareLink key={user.id} userId={user.id} />}
            {user?.avatarUrl && <button type="button" className="profile-btn" disabled={isAvatarDisabled}
              onClick={() => { if (window.confirm(t('media.confirmRemove'))) void deleteAvatar() }}>{t('media.deleteAvatar')}</button>}
            {coverUrl && <button type="button" className="profile-btn" disabled={isCoverDisabled}
              onClick={() => { if (window.confirm(t('media.confirmRemove'))) void deleteCover() }}>{t('media.deleteCover')}</button>}
          </div>

          {hasSaved && <p role="status" className="profile-feedback">{t('profileEditor.success')}</p>}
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

    {dialog === 'edit' && profile && <PersonalProfileForm profile={profile} onCancel={() => setDialog(undefined)}
      onSave={async changes => {
        await savePersonalProfile(changes)
        setDialog(undefined)
        setHasSaved(true)
      }} />}
    {dialog === 'password' && <ChangePasswordCard onClose={() => setDialog(undefined)} />}
  </SocialLayout>
}
