import type { Message } from './chat.api'

export function searchText(value: string) {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
}

export function sameDay(first: string, second: string) {
  return new Date(first).toDateString() === new Date(second).toDateString()
}

export function continuesGroup(first: Message, next?: Message) {
  return !!next && first.senderId === next.senderId && sameDay(first.createdAt, next.createdAt)
    && Math.abs(Date.parse(next.createdAt) - Date.parse(first.createdAt)) < 5 * 60_000
}

export function startsTimeBlock(previous: Message | undefined, current: Message) {
  return !previous || !sameDay(previous.createdAt, current.createdAt)
    || Date.parse(current.createdAt) - Date.parse(previous.createdAt) >= 30 * 60_000
}

export function chatDates(language: string) {
  const now = new Date()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const clock = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' })
  const shortDate = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'numeric' })
  const fullDate = new Intl.DateTimeFormat(language, { dateStyle: 'medium' })
  const time = (value: string) => clock.format(new Date(value))
  return {
    time,
    preview: (value: string) => sameDay(value, now.toISOString()) ? time(value) : shortDate.format(new Date(value)),
    day: (value: string, today: string, previous: string) => {
      if (sameDay(value, now.toISOString())) return today
      if (sameDay(value, yesterday.toISOString())) return previous
      return fullDate.format(new Date(value))
    },
  }
}
