import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { PersonalProfile, PersonalProfilePatch } from '../api/personal-profile.api'
import { PersonalProfileDetails } from './PersonalProfileDetails'

export function PersonalProfileForm({ profile, onSave }: {
  profile: PersonalProfile
  onSave: (changes: PersonalProfilePatch) => Promise<void>
}) {
  const { t } = useTranslation('social')
  const [fullName, setFullName] = useState(profile.fullName)
  const [bio, setBio] = useState(profile.bio ?? '')
  const [dateOfBirth, setDateOfBirth] = useState(profile.dateOfBirth ?? '')
  const [latestBirthday] = useState(() => new Date().toISOString().slice(0, 10))
  const [isSaving, setIsSaving] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [hasSaved, setHasSaved] = useState(false)

  const changes: PersonalProfilePatch = {}
  if (fullName.trim() !== profile.fullName) changes.fullName = fullName.trim()
  if (bio.trim() !== (profile.bio ?? '')) changes.bio = bio.trim() || null
  if (dateOfBirth !== (profile.dateOfBirth ?? '')) changes.dateOfBirth = dateOfBirth || null
  const isDirty = Object.keys(changes).length > 0
  const canSave = Boolean(fullName.trim()) && isDirty

  function resetFields() {
    setFullName(profile.fullName)
    setBio(profile.bio ?? '')
    setDateOfBirth(profile.dateOfBirth ?? '')
    setHasError(false)
    setHasSaved(false)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave || isSaving) return
    setHasError(false)
    setHasSaved(false)
    setIsSaving(true)
    try {
      await onSave(changes)
      setFullName(fullName.trim())
      setBio(bio.trim())
      setHasSaved(true)
    } catch {
      setHasError(true)
    } finally {
      setIsSaving(false)
    }
  }

  return <div className="settings-form-stack">
    <PersonalProfileDetails />
    <form className="profile-form" onSubmit={event => void submit(event)} aria-busy={isSaving}>
      <label>
        {t('personalProfile.fullName')}
        <input
          value={fullName}
          onChange={event => { setFullName(event.target.value); setHasSaved(false) }}
          autoComplete="name"
          maxLength={150}
          required
          disabled={isSaving}
        />
      </label>
      <label>
        <span className="profile-field-meta">
          <span>{t('personalProfile.bio')}</span>
          <span className="profile-field-count">{bio.length} / 200</span>
        </span>
        <textarea
          value={bio}
          onChange={event => { setBio(event.target.value); setHasSaved(false) }}
          maxLength={200}
          rows={3}
          disabled={isSaving}
        />
      </label>
      <label>
        {t('profile.birthday')}
        <input
          type="date"
          value={dateOfBirth}
          onChange={event => { setDateOfBirth(event.target.value); setHasSaved(false) }}
          min="0001-01-01"
          max={latestBirthday}
          disabled={isSaving}
        />
      </label>
      {hasSaved && <p role="status" className="profile-feedback">{t('profileEditor.success')}</p>}
      {hasError && <p role="alert" className="profile-feedback">{t('profileEditor.error')}</p>}
      <div className="profile-form-actions">
        <button type="submit" className="feed-primary" disabled={!canSave || isSaving}>
          {isSaving ? t('profileEditor.saving') : t('profile.save')}
        </button>
        <button type="button" className="profile-btn" disabled={!isDirty || isSaving} onClick={resetFields}>
          {t('settings.reset')}
        </button>
      </div>
    </form>
  </div>
}
