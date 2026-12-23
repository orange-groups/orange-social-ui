import { useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'

type ChatSearchProps = {
  label: string
  value: string
  onChange: (value: string) => void
  searchRef?: RefObject<HTMLInputElement | null>
}

export function ChatSearch({ label, value, onChange, searchRef }: ChatSearchProps) {
  const { t } = useTranslation('home')
  const local = useRef<HTMLInputElement>(null)
  const input = searchRef ?? local
  return <div className="chat-search">
    <FeedIcon name="search" />
    <input ref={input} type="search" placeholder={label} aria-label={label}
      value={value} onChange={event => onChange(event.target.value)} />
    {value && <button type="button" className="chat-search-clear" aria-label={t('clearSearch')}
      onClick={() => { onChange(''); input.current?.focus() }}>
      <FeedIcon name="close" />
    </button>}
  </div>
}
