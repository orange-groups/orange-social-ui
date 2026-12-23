import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { useChatRealtime } from '../chat-context'
import type { useChatThread } from '../useChatThread'

const EMOJI = ['😀', '😂', '🥰', '😍', '😎', '🥹', '😮', '😭', '❤️', '👍', '👏', '🙏', '🎉', '🔥', '✨', '🍊']

type ChatComposerProps = { thread: ReturnType<typeof useChatThread>; receiver?: string }

export function ChatComposer({ thread, receiver }: ChatComposerProps) {
  const { t } = useTranslation('social')
  const realtime = useChatRealtime()
  const input = useRef<HTMLTextAreaElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [isPickerOpen, setPickerOpen] = useState(false)
  const sending = thread.sendStatus === 'sending'
  const failed = thread.sendStatus === 'error'
  const showLike = !thread.draft && !sending
  const action = t(showLike ? 'chat.sendLike' : sending ? 'chat.sending' : failed ? 'chat.retrySend' : 'chat.send')

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (thread.canCompose && window.matchMedia('(min-width: 761px) and (pointer: fine)').matches
      && !document.activeElement?.matches('input, textarea, [contenteditable]')) {
      input.current?.focus({ preventScroll: true })
    }
  }, [thread.canCompose])

  function change(value: string) {
    thread.type(value)
    clearTimeout(timer.current)
    if (receiver && value.trim()) timer.current = setTimeout(() => realtime.emitTyping(receiver, false), 2500)
  }

  function insert(emoji: string) {
    const field = input.current
    if (!field || sending || !thread.canCompose) return
    const { selectionStart: start, selectionEnd: end, value, maxLength } = field
    const next = value.slice(0, start) + emoji + value.slice(end)
    if (next.length <= maxLength) {
      field.setRangeText(emoji, start, end, 'end')
      change(next)
    }
    setPickerOpen(false)
    field.focus({ preventScroll: true })
  }

  function send(value = thread.draft) {
    if (!thread.canSend || sending || !value.trim()) return
    clearTimeout(timer.current)
    setPickerOpen(false)
    void thread.send(value)
    input.current?.focus({ preventScroll: true })
  }

  return <form className="chat-composer" onSubmit={event => { event.preventDefault(); send() }}>
    {failed && <p role="alert">{t('chat.sendError')}</p>}
    {typeof thread.sendStatus === 'object' && <RateLimitNotice {...thread.sendStatus} />}
    <div className="chat-input">
      <textarea ref={input} rows={1} maxLength={5000} value={thread.draft} disabled={!thread.canCompose} readOnly={sending}
        placeholder={t('chat.compose')} aria-label={t('chat.compose')} title={t('chat.shortcuts')} enterKeyHint="send"
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            send()
          }
        }} onChange={event => change(event.target.value)} />
      <div className="chat-emoji" onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPickerOpen(false)
      }} onKeyDown={event => {
        if (event.key === 'Escape' && isPickerOpen) {
          event.preventDefault()
          event.stopPropagation()
          setPickerOpen(false)
          input.current?.focus({ preventScroll: true })
        }
      }}>
        <button type="button" className="feed-icon-button" aria-label={t('chat.emoji')} title={t('chat.emoji')}
          disabled={!thread.canCompose || sending} aria-expanded={isPickerOpen} onClick={() => setPickerOpen(open => !open)}>
          <FeedIcon name="smile" />
        </button>
        {isPickerOpen && <div className="chat-emoji-list" role="group" aria-label={t('chat.emoji')}
          onMouseDown={event => event.preventDefault()}>
          {EMOJI.map(emoji => <button type="button" key={emoji} onClick={() => insert(emoji)}>{emoji}</button>)}
        </div>}
      </div>
    </div>
    <button className="chat-send feed-icon-button" type={showLike ? 'button' : 'submit'}
      onClick={showLike ? () => send('👍') : undefined}
      disabled={!thread.canSend || sending || (!showLike && !thread.draft.trim())}
      aria-label={action} title={action} aria-busy={sending}>
      <FeedIcon name={showLike ? 'like' : sending || failed ? 'refresh' : 'send'} />
    </button>
  </form>
}
