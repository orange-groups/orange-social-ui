import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import { FollowButton, FriendRequestActions, type FriendSummary } from '../../friends'
import { PublicPostsSection } from '../../posts'
import { ProfileShareLink } from '../components/ProfileShareLink'
import { BlockDialog } from '../components/BlockDialog'
import { SocialLayout } from '../components/SocialLayout'
import { usePublicProfile } from '../hooks/usePublicProfile'
import '../profile.css'

const UUID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i

export function PublicProfilePage() {
  const { userId } = useParams()
  return userId && UUID.test(userId)
    ? <PublicProfileView key={userId} userId={userId} />
    : <ProfileNotFound />
}

function ProfileNotFound() {
  const { t } = useTranslation('social')
  const { user } = useSession()
  usePageTitle(t('publicProfile.title'))
  return <SocialLayout title={t('publicProfile.title')}>
    <section className="social-card profile-state-card">
      <p role="status">{t('publicProfile.notFound')}</p>
      <Link to={user ? '/profile' : '/home'} className="social-text-link">{t(user ? 'publicProfile.back' : 'nav.feed')}</Link>
    </section>
  </SocialLayout>
}

function PublicProfileView({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation(['social', 'people'])
  const navigate = useNavigate()
  const [target, setTarget] = useState<FriendSummary>()
  const { user } = useSession()
  const { state, retry, updateRelationship, updateFollow } = usePublicProfile(userId)
  const profile = state.status === 'loaded' ? state.profile : null
  const title = profile?.fullName ?? t('publicProfile.title')
  usePageTitle(title)

  if (state.status === 'notFound' && !target) return <ProfileNotFound />
  return <SocialLayout title={title}>
    {target && <BlockDialog person={target} action="block" onClose={() => setTarget(undefined)}
      onSuccess={() => navigate('/friends?view=blocked', { replace: true })} />}
    <div className="social-stack">
      {state.status === 'loading' && <section className="social-card profile-state-card">
        <p role="status">{t('personalProfile.loading')}</p>
      </section>}
      {state.status === 'error' && <section className="social-card profile-state-card">
        <p role="alert" className="profile-feedback">{t('publicProfile.error')}</p>
        <button type="button" className="feed-primary" onClick={retry}>{t('personalProfile.retry')}</button>
      </section>}
      {profile && <>
        <section className="social-card profile-hero">
          <div className="profile-cover">
            {profile.coverUrl && <img className="profile-cover-img" src={profile.coverUrl} alt="" />}
          </div>
          <div className="profile-header-body">
            <div className="profile-identity">
              <div className="profile-avatar"><MemberAvatar user={profile} /></div>
              <div className="profile-names">
                <h2>{profile.fullName}</h2>
                <p className="profile-handle">@{profile.username}</p>
              </div>
            </div>

            {profile.bio && <p className="profile-bio">{profile.bio}</p>}

            <ul className="profile-meta">
              <li>{t('publicProfile.friendCount', { count: profile.friendCount })}</li>
              <li aria-live="polite">{t('follow.followers', { count: profile.followerCount })}</li>
              <li>{t('follow.following', { count: profile.followingCount })}</li>
              <li>{t('publicProfile.joined', {
                date: new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(new Date(profile.createdAt)),
              })}</li>
            </ul>

            <div className="profile-actions">
              {profile.relationship.status !== 'self' && <div className="profile-relationship-actions">
                {user
                  ? <FollowButton key={user.id} userId={profile.id} name={profile.fullName}
                    isFollowing={profile.isFollowing} onChange={updateFollow} />
                  : <Link to="/login" state={{ from: `/profile/${profile.id}` }} className="feed-primary">{t('follow.add')}</Link>}
                {profile.relationship.status !== 'friends' && <Link to={`/chat?with=${encodeURIComponent(profile.id)}`} className="profile-btn">{t('chat.open')}</Link>}
                {user
                  ? <FriendRequestActions receiverId={profile.id} receiverName={profile.fullName} relationship={profile.relationship} onChange={updateRelationship} onStale={retry} showNoneStatus={false} />
                  : <Link to="/login" state={{ from: `/profile/${profile.id}` }} className="profile-btn">{t('friends.add')}</Link>}
                {user && <button type="button" className="profile-btn profile-block-btn"
                  aria-haspopup="dialog" onClick={() => setTarget(profile)}>{t('blocks.add', { ns: 'people' })}</button>}
              </div>}
              {profile.relationship.status === 'self' && (
                <Link to="/profile" className="profile-btn">{t('publicProfile.back')}</Link>
              )}
              <ProfileShareLink key={profile.id} userId={profile.id} />
            </div>
          </div>
        </section>

        <PublicPostsSection authorId={profile.id} />
      </>}
    </div>
  </SocialLayout>
}
