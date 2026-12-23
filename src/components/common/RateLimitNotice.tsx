import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

export function RateLimitNotice({ retryAfter }: { retryAfter: number }) {
  const { t } = useTranslation('social')
  const [seconds, setSeconds] = useState(retryAfter)
  useEffect(() => {
    const until = Date.now() + retryAfter * 1000
    const timer = window.setInterval(() => {
      const remaining = Math.ceil((until - Date.now()) / 1000)
      setSeconds(remaining)
      if (remaining <= 0) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [retryAfter])

  return seconds > 0 ? <p role="alert" className="write-rate-notice">
    <span className="sr-only">{t('rateLimit', { count: retryAfter })}</span>
    <span aria-hidden="true">{t('rateLimit', { count: seconds })}</span>
  </p> : null
}
