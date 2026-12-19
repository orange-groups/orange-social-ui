import { useState } from 'react'

type Member = { fullName: string; avatarUrl: string | null }

export function MemberAvatar({ user }: { user: Member }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const { avatarUrl, fullName } = user
  if (avatarUrl && avatarUrl !== failedUrl) {
    return <img className="feed-avatar" src={avatarUrl} alt="" loading="lazy" onError={() => setFailedUrl(avatarUrl)} />
  }
  return <span className="feed-avatar feed-self" aria-hidden="true">{fullName.trim().charAt(0).toUpperCase()}</span>
}
