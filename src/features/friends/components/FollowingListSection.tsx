import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { usePagedResource } from '../../../hooks/usePagedResource'
import { useSession } from '../../auth'
import { getFollowing } from '../api/follows.api'
import { useRelationshipRevision } from '../relationship-store'
import { FollowButton } from './FollowButton'

export function FollowingListSection() {
  const { t } = useTranslation('social')
  const { user } = useSession()
  const revision = useRelationshipRevision('remote-following')
  const list = usePagedResource(`${user?.id}:${revision}`, getFollowing)
  return <section className="people-section-card">
    <div className="people-section-head"><h2>{t('recommended.following')}</h2></div>
    {list.isLoading && <p role="status">{t('friendsList.loading')}</p>}
    {list.hasError && <div className="people-state-box">
      <p role="alert">{t('follow.listError')}</p>
      <button type="button" className="people-secondary-btn" onClick={list.refresh}>{t('personalProfile.retry')}</button>
    </div>}
    {!list.hasError && !list.isLoading && !list.items.length && !list.cursor && <div className="people-state-box">
      <p role="status" className="people-state-title">{t('follow.empty')}</p>
      <Link className="people-state-cta" to="/search">{t('follow.find')}</Link>
    </div>}
    <ul className="friends-list">
      {list.items.map(person => <li key={person.id} className="people-list-row">
        <Link className="friends-list-person" to={`/profile/${person.id}`}>
          <MemberAvatar user={person} />
          <div className="people-identity-text"><strong>{person.fullName}</strong><small>@{person.username}</small></div>
        </Link>
        <FollowButton userId={person.id} name={person.fullName} isFollowing
          onChange={() => list.updateItems(items => items.filter(item => item.id !== person.id))} />
      </li>)}
    </ul>
    {list.cursor && <div className="people-pagination">
      {list.more === 'error' && <p role="alert">{t('follow.listError')}</p>}
      <button type="button" className="people-secondary-btn" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>
        {t(list.more === 'loading' ? 'friendsList.loading' : list.more === 'error' ? 'personalProfile.retry' : 'friendsList.more')}
      </button>
    </div>}
  </section>
}
