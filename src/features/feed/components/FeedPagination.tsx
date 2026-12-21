import { useEffect, useEffectEvent, useRef } from 'react'
import { useTranslation } from 'react-i18next'

type FeedPaginationProps = {
  cursor: string
  status: 'idle' | 'loading' | 'error'
  loadMore: () => Promise<void>
}

/** Keep the button available for keyboard navigation, retry and older browsers. */
export function FeedPagination({ cursor, status, loadMore }: FeedPaginationProps) {
  const { t } = useTranslation('home')
  const button = useRef<HTMLButtonElement>(null)
  const requestNext = useEffectEvent(() => {
    if (status === 'idle') void loadMore()
  })

  useEffect(() => {
    const target = button.current
    if (!target || status !== 'idle' || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      observer.disconnect()
      requestNext()
    }, { rootMargin: '0px 0px 280px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [cursor, status])

  return <>
    {status === 'error' && <p role="alert">{t('friendFeed.moreError')}</p>}
    <button ref={button} type="button" className="feature-control feed-primary feed-more"
      disabled={status === 'loading'} aria-busy={status === 'loading'} onClick={() => void loadMore()}>
      {t(status === 'loading' ? 'friendFeed.loading' : status === 'error' ? 'friendFeed.retry' : 'friendFeed.more')}
    </button>
  </>
}
