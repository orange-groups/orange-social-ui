import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PostReaction } from '../../posts/api/posts.api'
import { POST_REACTIONS, REACTION_EMOJI } from '../../posts/reactions'
import { FeedIcon } from './FeedIcon'

const HOVER_DELAY_MS = 200
const LONG_PRESS_MS = 380

export function FeedPostActions({ reaction, shareData, onReact, commentsId, isCommentsOpen, onToggleComments, isReacting, isSending, onRequireLogin }: {
  reaction?: PostReaction | null
  shareData?: { url: string } | { text: string }
  isReacting?: boolean
  isSending?: boolean
  onReact: (reaction: PostReaction) => void
  commentsId: string
  isCommentsOpen: boolean
  onToggleComments: () => void
  onRequireLogin?: () => void
}) {
  const { t } = useTranslation('home')
  const [isReactionPickerOpen, setIsReactionPickerOpen] = useState(false)
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  const reactionPickerId = useId()
  const pickerRef = useRef<HTMLDivElement>(null)
  const reactionButton = useRef<HTMLButtonElement>(null)
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pointerResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const longPressTriggeredRef = useRef(false)
  const pointerDownRef = useRef(false)
  const suppressNextFocusOpenRef = useRef(false)
  const shareContent = shareData && ('url' in shareData ? shareData.url : shareData.text)

  function clearHoverTimers() {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  function clearLongPressTimer() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  useEffect(() => () => {
    clearHoverTimers()
    clearLongPressTimer()
    if (pointerResetTimerRef.current) {
      clearTimeout(pointerResetTimerRef.current)
      pointerResetTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!isReactionPickerOpen) return
    function handleOutsidePointerDown(event: PointerEvent) {
      if (pickerRef.current && event.target instanceof Node && !pickerRef.current.contains(event.target)) {
        clearHoverTimers()
        setIsReactionPickerOpen(false)
      }
    }
    document.addEventListener('pointerdown', handleOutsidePointerDown)
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown)
  }, [isReactionPickerOpen])

  function closeReactionPicker(restoreFocus = false) {
    clearHoverTimers()
    setIsReactionPickerOpen(false)
    if (restoreFocus) {
      suppressNextFocusOpenRef.current = true
      reactionButton.current?.focus()
    }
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
      </button> : <div className="feed-reaction-picker" ref={pickerRef}
        onPointerEnter={event => {
          if (event.pointerType === 'touch') return
          clearHoverTimers()
          openTimerRef.current = setTimeout(() => {
            openTimerRef.current = null
            setIsReactionPickerOpen(true)
          }, HOVER_DELAY_MS)
        }}
        onPointerLeave={event => {
          if (event.pointerType === 'touch') return
          clearHoverTimers()
          closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null
            setIsReactionPickerOpen(false)
          }, HOVER_DELAY_MS)
        }}
        onPointerDown={() => {
          pointerDownRef.current = true
          if (pointerResetTimerRef.current) clearTimeout(pointerResetTimerRef.current)
          pointerResetTimerRef.current = setTimeout(() => {
            pointerResetTimerRef.current = null
            pointerDownRef.current = false
          }, 0)
        }}
        onFocus={() => {
          if (suppressNextFocusOpenRef.current) {
            suppressNextFocusOpenRef.current = false
            return
          }
          if (!pointerDownRef.current && !isReacting) setIsReactionPickerOpen(true)
        }}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            clearHoverTimers()
            setIsReactionPickerOpen(false)
          }
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && isReactionPickerOpen) {
            event.preventDefault()
            event.stopPropagation()
            closeReactionPicker(true)
          }
        }}>
        <button type="button" ref={reactionButton} aria-expanded={isReactionPickerOpen} aria-controls={reactionPickerId}
          aria-label={reaction ? t('currentReaction', { reaction: t(reaction) }) : undefined}
          disabled={isReacting} data-reacted={Boolean(reaction)} data-reaction={reaction ?? undefined}
          onPointerDown={event => {
            if (event.pointerType !== 'touch' || isReacting) return
            longPressTriggeredRef.current = false
            touchStartRef.current = { x: event.clientX, y: event.clientY }
            clearLongPressTimer()
            longPressTimerRef.current = setTimeout(() => {
              longPressTimerRef.current = null
              longPressTriggeredRef.current = true
              setIsReactionPickerOpen(true)
            }, LONG_PRESS_MS)
          }}
          onPointerMove={event => {
            if (!touchStartRef.current) return
            const dx = event.clientX - touchStartRef.current.x
            const dy = event.clientY - touchStartRef.current.y
            if (Math.hypot(dx, dy) > 10) {
              clearLongPressTimer()
              touchStartRef.current = null
            }
          }}
          onPointerUp={() => {
            clearLongPressTimer()
            touchStartRef.current = null
          }}
          onPointerCancel={() => {
            clearLongPressTimer()
            touchStartRef.current = null
          }}
          onContextMenu={event => {
            if (longPressTriggeredRef.current) event.preventDefault()
          }}
          onClick={() => {
            if (longPressTriggeredRef.current) {
              longPressTriggeredRef.current = false
              return
            }
            clearHoverTimers()
            setIsReactionPickerOpen(false)
            onReact(reaction ?? 'love')
          }}>
          {reaction ? <span className="feed-reaction-emoji" aria-hidden="true">{REACTION_EMOJI[reaction]}</span> : <FeedIcon name="heart" />}
          {!reaction && t('react')}
        </button>
        <div id={reactionPickerId} className="feed-reaction-options" role="group" aria-label={t('react')} hidden={!isReactionPickerOpen}>
          {POST_REACTIONS.map(option => <button key={option} type="button" data-reaction={option}
            data-label={t(option)}
            aria-label={reaction === option ? t('undoReaction', { reaction: t(option) }) : t(option)}
            aria-pressed={reaction === option}
            disabled={isReacting}
            onClick={event => {
              onReact(option)
              closeReactionPicker(event.detail === 0)
            }}>
            <span aria-hidden="true">{REACTION_EMOJI[option]}</span>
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
