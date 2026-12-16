import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  busy?: boolean
  onPrevious?: () => void
  onNext?: () => void
}

export function StoryDialog({ title, onClose, children, busy, onPrevious, onNext }: Props) {
  const { t } = useTranslation('home')
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog ref={ref} className="story-dialog" aria-label={title}
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
      onKeyDown={event => {
        if (busy) return
        if (event.key === 'ArrowLeft') onPrevious?.()
        if (event.key === 'ArrowRight') onNext?.()
      }}>
      <header>
        <h2>{title}</h2>
        <button type="button" disabled={busy} aria-label={t('story.close')} onClick={onClose}><FeedIcon name="close" /></button>
      </header>
      {children}
    </dialog>
  )
}
