import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from './FeedIcon'

type Reaction = 'like' | 'love'

export function FeedPostActions({ reaction, shareData, onReact, commentsId, isCommentsOpen, onToggleComments, isReacting, isSending, onRequireLogin }: {
  reaction?: Reaction | null
  shareData?: { url: string } | { text: string }
  isReacting?: boolean
  isSending?: boolean
  onReact: (reaction: Reaction) => void
  commentsId: string
  isCommentsOpen: boolean
  onToggleComments: () => void
  onRequireLogin?: () => void
}) {
  const { t } = useTranslation('home')
  const [isReactionPickerOpen, setIsReactionPickerOpen] = useState(false)
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  const reactionPickerId = useId()
  const reactionButton = useRef<HTMLButtonElement>(null)
  const shareContent = shareData && ('url' in shareData ? shareData.url : shareData.text)

  function closeReactionPicker() {
    setIsReactionPickerOpen(false)
    reactionButton.current?.focus()
  }

  async function share() {
    if (!shareData || !shareContent) return
    setShareStatus('idle')
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData)
        return
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
      }
    }

    try {
      await navigator.clipboard.writeText(shareContent)
      setShareStatus('copied')
    } catch {
      setShareStatus('manual')
    }
  }

  return <>
    <div className="feed-post-actions">
      {onRequireLogin ? <button type="button" onClick={onRequireLogin}>
        <FeedIcon name="heart" />{t('react')}
      </button> : <div className="feed-reaction-picker"
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsReactionPickerOpen(false)
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && isReactionPickerOpen) {
            event.stopPropagation()
            closeReactionPicker()
          }
        }}>
        <button type="button" ref={reactionButton} aria-expanded={isReactionPickerOpen} aria-controls={reactionPickerId}
          aria-label={reaction ? t('currentReaction', { reaction: t(reaction) }) : undefined}
          disabled={isReacting} data-reacted={Boolean(reaction)} onClick={() => setIsReactionPickerOpen(current => !current)}>
          <FeedIcon name={reaction === 'like' ? 'like' : 'heart'} />{t(reaction ?? 'react')}
        </button>
        <div id={reactionPickerId} className="feed-reaction-options" role="group" aria-label={t('react')} hidden={!isReactionPickerOpen}>
          {(['like', 'love'] as const).map(option => <button key={option} type="button" aria-pressed={reaction === option}
            onClick={() => { onReact(option); closeReactionPicker() }}>
            <FeedIcon name={option === 'like' ? 'like' : 'heart'} />
            {reaction === option ? t('undoReaction', { reaction: t(option) }) : t(option)}
          </button>)}
        </div>
      </div>}
      <button type="button" disabled={isSending} aria-expanded={onRequireLogin ? undefined : isCommentsOpen}
        aria-controls={isCommentsOpen ? commentsId : undefined} onClick={onRequireLogin ?? onToggleComments}>
        <FeedIcon name="comment" />{t('comment')}
      </button>
      {shareData && <button type="button" onClick={() => void share()}>
        <FeedIcon name="share" />{t('share')}
      </button>}
    </div>
    {shareContent && shareStatus === 'copied' && <p className="feed-share-feedback" role="status">{t('shareCopied')}</p>}
    {shareContent && shareStatus === 'manual' && <label className="feed-share-feedback">
      {t('shareManual')}<input readOnly value={shareContent} onFocus={event => event.currentTarget.select()} />
    </label>}
  </>
}
