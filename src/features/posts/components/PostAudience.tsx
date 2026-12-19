import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { PersonalPost } from '../api/posts.api'

type Audience = PersonalPost['privacy']
const ICONS = { public: 'globe', friends: 'friends', only_me: 'lock' } as const

export function PostAudience({ value, onChange, disabled }: {
  value: Audience
  onChange: (value: Audience) => void
  disabled: boolean
}) {
  const { t } = useTranslation('social')
  return <label className="post-audience">
    <FeedIcon name={ICONS[value]} />
    <select aria-label={t('postOptions.audience')} value={value} disabled={disabled}
      onChange={event => onChange(event.target.value as Audience)}>
      {(['public', 'friends', 'only_me'] as const).map(option =>
        <option key={option} value={option}>{t(`ownPosts.${option}`)}</option>)}
    </select>
  </label>
}
