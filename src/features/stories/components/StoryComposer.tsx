import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { Story } from '../api/stories.api'
import { useStoryDraft } from '../hooks/useStoryDraft'
import { StoryDialog } from './StoryDialog'

export function StoryComposer({ onClose, onCreated }: { onClose: () => void; onCreated: (story: Story) => void }) {
  const { t } = useTranslation('home')
  const input = useRef<HTMLInputElement>(null)
  const draft = useStoryDraft(onCreated)
  return (
    <StoryDialog title={t('story.create')} busy={draft.isBusy} onClose={() => { draft.discard(); onClose() }}>
      <form className="story-form" onSubmit={event => { event.preventDefault(); void draft.publish() }}>
        <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp"
          onChange={event => {
            const file = event.target.files?.[0]
            if (file) draft.choose(file)
            event.target.value = ''
          }} />
        <button className="story-picker" disabled={draft.isBusy} type="button" onClick={() => input.current?.click()}>
          {draft.preview && draft.stage !== 'invalid'
            ? <><img src={draft.preview} alt="" onError={draft.invalid} /><span>{t('story.replace')}</span></>
            : <><FeedIcon name="photo" /><strong>{t('photo')}</strong><small>{t('story.hint')}</small></>}
        </button>
        <label>{t('story.caption')}
          <textarea rows={2} maxLength={500} disabled={draft.isBusy} value={draft.caption}
            onChange={event => draft.setCaption(event.target.value)} placeholder={t('story.placeholder')} />
        </label>
        <label className="story-audience">{t('story.audience')}
          <select disabled={draft.isBusy} value={draft.audience}
            onChange={event => draft.setAudience(event.target.value === 'only_me' ? 'only_me' : 'friends')}>
            <option value="friends">{t('friendsOnly')}</option>
            <option value="only_me">{t('onlyMe')}</option>
          </select>
        </label>
        <p>{t('story.lifetime')}</p>
        {draft.stage !== 'idle' && !draft.isBusy && <p role="alert">{t(`story.${draft.stage}`)}</p>}
        <button className="feed-primary" type="submit" disabled={!draft.preview || draft.isBusy || draft.stage === 'invalid'} aria-busy={draft.isBusy}>
          {t(draft.stage === 'uploading' || draft.stage === 'publishing' ? `story.${draft.stage}` : 'story.publish')}
        </button>
      </form>
    </StoryDialog>
  )
}
