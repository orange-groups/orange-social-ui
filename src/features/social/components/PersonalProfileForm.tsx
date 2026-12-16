import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { PersonalProfile, PersonalProfilePatch } from '../api/personal-profile.api'
import { PersonalProfileDetails } from './PersonalProfileDetails'
import { ProfileDialog } from './ProfileDialog'

export function PersonalProfileForm({ profile, onSave, onCancel }: {
  profile: PersonalProfile
  onSave: (changes: PersonalProfilePatch) => Promise<void>
  onCancel: () => void
}) {
  const { t } = useTranslation('social')
  const [fullName, setFullName] = useState(profile.fullName)
  const [bio, setBio] = useState(profile.bio ?? '')
  const [dateOfBirth, setDateOfBirth] = useState(profile.dateOfBirth ?? '')
  const [latestBirthday] = useState(() => new Date().toISOString().slice(0, 10))
  const [isSaving, setIsSaving] = useState(false)
  const [hasError, setHasError] = useState(false)

  const changes: PersonalProfilePatch = {}
  if (fullName.trim() !== profile.fullName) changes.fullName = fullName.trim()
  if (bio.trim() !== (profile.bio ?? '')) changes.bio = bio.trim() || null
  if (dateOfBirth !== (profile.dateOfBirth ?? '')) changes.dateOfBirth = dateOfBirth || null
  const canSave = Boolean(fullName.trim()) && Object.keys(changes).length > 0

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave || isSaving) return
    setHasError(false)
    setIsSaving(true)
    try {
      await onSave(changes)
    } catch {
      setHasError(true)
      setIsSaving(false)
    }
  }

  return <ProfileDialog title={t('profileEditor.edit')} isBusy={isSaving} onClose={onCancel}>
    <PersonalProfileDetails />
    <form className="profile-form" onSubmit={event => void submit(event)} aria-busy={isSaving}>
      <label>
        {t('personalProfile.fullName')}
        <input value={fullName} onChange={event => setFullName(event.target.value)} autoComplete="name" maxLength={150} required disabled={isSaving} />
      </label>
      <label>
        <span className="profile-field-meta">
          <span>{t('personalProfile.bio')}</span>
          <span className="profile-field-count">{bio.length} / 200</span>
        </span>
        <textarea value={bio} onChange={event => setBio(event.target.value)} maxLength={200} rows={3} disabled={isSaving} />
      </label>
      <label>
        {t('profile.birthday')}
        <input type="date" value={dateOfBirth} onChange={event => setDateOfBirth(event.target.value)} min="0001-01-01" max={latestBirthday} disabled={isSaving} />
      </label>
      {hasError && <p role="alert" className="profile-feedback">{t('profileEditor.error')}</p>}
      <div className="profile-form-actions">
        <button type="submit" className="feed-primary" disabled={!canSave || isSaving}>
          {isSaving ? t('profileEditor.saving') : t('profile.save')}
        </button>
        <button type="button" className="profile-btn" disabled={isSaving} onClick={onCancel}>
          {t('profileEditor.cancel')}
        </button>
      </div>
    </form>
  </ProfileDialog>
}
