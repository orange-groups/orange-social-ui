import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'

type Props = { title: string; children: ReactNode; onClose: () => void; isBusy?: boolean }

export function ProfileDialog({ title, children, onClose, isBusy }: Props) {
  const { t } = useTranslation('social')
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return <dialog className="profile-dialog" ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); if (!isBusy) onClose() }}
    onClick={event => { if (!isBusy && event.target === event.currentTarget) onClose() }}>
    <div className="profile-dialog-shell">
      <header className="profile-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="feed-icon-button" aria-label={t('profile.closeDialog')}
          disabled={isBusy} onClick={onClose}><FeedIcon name="close" /></button>
      </header>
      <div className="profile-dialog-body">{children}</div>
    </div>
  </dialog>
}
