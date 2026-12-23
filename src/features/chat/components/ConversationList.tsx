import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import type { usePagedResource } from '../../../hooks/usePagedResource'
import { usePrivateDraft } from '../../../hooks/usePrivateDraft'
import { useSession } from '../../auth'
import { useFriendsList } from '../../friends'
import type { ChatUser, Conversation } from '../chat.api'
import { chatDates, searchText } from '../chat-format'
import { ChatContactList } from './ChatContactList'
import { ChatSearch } from './ChatSearch'

type SelectChat = (user: ChatUser | null, button: HTMLButtonElement, conversation?: Conversation) => void

export function NewChatContacts({ peerId, onSelect }: { peerId?: string; onSelect: SelectChat }) {
  const { state, retry, loadMore, more } = useFriendsList('friends')
  const [query, setQuery] = useState('')
  const people = state.status === 'ready' ? state.page.items.map(item => item.user) : []
  return <ChatContactList people={people} showManageFriendsLink status={state.status}
    isEmpty={state.status === 'ready' && !people.length} hasMore={state.status === 'ready' && !!state.page.nextCursor}
    moreStatus={more} query={query} onQueryChange={setQuery} selectedId={peerId}
    onSelect={onSelect} onRetry={retry} onLoadMore={() => void loadMore()} />
}

function Preview({ conversation }: { conversation: Conversation }) {
  const { t } = useTranslation(['social', 'home'])
  const { user } = useSession()
  const [draft] = usePrivateDraft(`chat:${conversation.peer?.id ?? conversation.id}`, '')
  const message = conversation.latestMessage
  if (draft.trim()) return <span><em>{t('chat.draft', { ns: 'home' })}: </em>{draft}</span>
  return <span>{message?.senderId === user?.id && message && `${t('chat.you')}: `}{message?.content}</span>
}

type ConversationListProps = {
  list: ReturnType<typeof usePagedResource<Conversation>>
  activeId?: string
  onSelect: SelectChat
  onStart: () => void
}

export function ConversationList({ list, activeId, onSelect, onStart }: ConversationListProps) {
  const { t, i18n } = useTranslation('social')
  const [query, setQuery] = useState('')
  const needle = searchText(query)
  const visible = list.items.filter(item => searchText(item.peer?.fullName ?? t('chat.unavailable')).includes(needle))
  const dates = chatDates(i18n.language)
  return <>
    {!!list.items.length && <ChatSearch label={t('chat.search')} value={query} onChange={setQuery} />}
    <div className="chat-recent">
      {list.isLoading && <p role="status">{t('chat.loading')}</p>}
      {list.hasError && <p role="alert">{t('chat.loadError')} <button type="button" onClick={list.refresh}>{t('personalProfile.retry')}</button></p>}
      {!list.isLoading && !list.hasError && !list.items.length && <div className="chat-no-contacts">
        <p>{t('chat.empty')}</p><button type="button" onClick={onStart}>{t('chat.new')}</button>
      </div>}
      {!!list.items.length && !visible.length && <p role="status">{t('chat.noMatch')}</p>}
      {visible.map(item => {
        const name = item.peer?.fullName ?? t('chat.unavailable')
        const date = item.latestMessage?.createdAt
        return <button key={item.id} type="button" className="chat-conversation" data-unread={item.unreadCount > 0}
          aria-pressed={item.id === activeId} onClick={event => onSelect(item.peer, event.currentTarget, item)}>
          <MemberAvatar user={item.peer ?? { fullName: '?', avatarUrl: null }} />
          <span className="chat-preview">
            <strong>{name}</strong>
            {date && <time dateTime={date}>{dates.preview(date)}</time>}
            <Preview conversation={item} />
            {item.unreadCount > 0 && <b aria-label={t('chat.unread', { count: item.unreadCount })}>
              {item.unreadCount > 99 ? '99+' : item.unreadCount}
            </b>}
          </span>
        </button>
      })}
      {list.more === 'error' && <p role="alert">{t('chat.loadError')}</p>}
      {list.cursor && <button className="chat-more" type="button" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>
        {t(list.more === 'loading' ? 'chat.loading' : list.more === 'error' ? 'personalProfile.retry' : 'chat.more')}
      </button>}
    </div>
  </>
}
