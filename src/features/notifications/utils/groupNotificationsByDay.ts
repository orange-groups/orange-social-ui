import type { NotificationItem } from '../api/notifications.api'

export type NotificationDayGroup = {
  key: string
  kind: 'today' | 'yesterday' | 'date' | 'earlier'
  date: Date | null
  items: NotificationItem[]
}

function localDayKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function groupNotificationsByDay(items: readonly NotificationItem[], now: Date = new Date()): NotificationDayGroup[] {
  const todayKey = localDayKey(now)
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const yesterdayKey = localDayKey(yesterday)

  const groups: NotificationDayGroup[] = []
  const byKey = new Map<string, NotificationDayGroup>()

  for (const item of items) {
    const parsed = new Date(item.createdAt)
    const isValid = !Number.isNaN(parsed.getTime())
    const key = isValid ? localDayKey(parsed) : 'earlier'
    let group = byKey.get(key)
    if (!group) {
      const kind: NotificationDayGroup['kind'] = !isValid
        ? 'earlier'
        : key === todayKey
          ? 'today'
          : key === yesterdayKey
            ? 'yesterday'
            : 'date'
      group = {
        key,
        kind,
        date: isValid ? new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()) : null,
        items: [],
      }
      byKey.set(key, group)
      groups.push(group)
    }
    group.items.push(item)
  }

  return groups
}
