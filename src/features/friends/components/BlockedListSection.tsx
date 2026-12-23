import { useTranslation } from 'react-i18next'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { usePagedResource } from '../../../hooks/usePagedResource'
import { useSession } from '../../auth'
import { getBlockedUsers } from '../api/blocks.api'
import type { UserSummary } from '../api/friends-list.api'
import { useRelationshipRevision } from '../relationship-store'
import './friends-list.css'

export function BlockedListSection({ onUnblock }: { onUnblock: (person: UserSummary) => void }) {
  const { t } = useTranslation(['people', 'social'])
  const { user } = useSession()
  const revision = useRelationshipRevision('blocks')
  const list = usePagedResource(`${user?.id}:${revision}`, getBlockedUsers)
  return <section className="people-section-card">
    <div className="people-section-head"><h2>{t('blocks.title')}</h2></div>
    {list.isLoading && <p role="status">{t('friendsList.loading', { ns: 'social' })}</p>}
    {list.hasError && <div className="people-state-box">
      <p role="alert">{t('friendsList.error', { ns: 'social' })}</p>
      <button type="button" className="people-secondary-btn" onClick={list.refresh}>{t('personalProfile.retry', { ns: 'social' })}</button>
    </div>}
    {!list.hasError && !list.isLoading && !list.items.length && <div className="people-state-box">
      <p role="status" className="people-state-title">{t('blocks.empty')}</p>
    </div>}
    <ul className="friends-list">
      {list.items.map(person => <li className="people-list-row" key={person.id}>
        <div className="friends-list-person">
          <MemberAvatar user={person} />
          <div className="people-identity-text"><strong>{person.fullName}</strong><small>@{person.username}</small></div>
        </div>
        <button className="people-secondary-btn" type="button" aria-haspopup="dialog"
          aria-label={`${t('blocks.remove')} ${person.fullName}`} onClick={() => onUnblock(person)}>
          {t('blocks.remove')}
        </button>
      </li>)}
    </ul>
    {list.cursor && <div className="people-pagination">
      {list.more === 'error' && <p role="alert">{t('friends.moreError')}</p>}
      <button type="button" className="people-secondary-btn" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>
        {t(list.more === 'loading' ? 'friendsList.loading' : list.more === 'error' ? 'personalProfile.retry' : 'friendsList.more', { ns: 'social' })}
      </button>
    </div>}
  </section>
}
