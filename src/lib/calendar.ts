import type { ConfirmedSlot, ScheduleEvent } from '../types/schedule'
import { formatDateShort } from './timeSlots'

/**
 * LINE / Slack / Discord にそのまま貼れる確定案内文を生成する
 */
export function buildAnnouncementText(
  event: ScheduleEvent,
  slot: ConfirmedSlot,
  attendees: string[],
  shareUrl?: string
): string {
  const dateLabel = formatDateShort(slot.date)
  const lines = [
    `「${event.title}」の日程が決まりました！`,
    `日時：${dateLabel} ${slot.startTime}〜${slot.endTime}`,
  ]
  if (attendees.length > 0) {
    lines.push(`参加予定：${attendees.join('、')}`)
  }
  if (event.description.trim()) {
    lines.push(`メモ：${event.description.trim()}`)
  }
  if (shareUrl) {
    lines.push(`詳細：${shareUrl}`)
  }
  return lines.join('\n')
}

function toCompactDateTime(date: string, time: string): string {
  const d = date.replace(/-/g, '')
  const t = time.replace(/:/g, '') + '00'
  return `${d}T${t}`
}

/**
 * Googleカレンダーの予定追加URLを生成する（ローカルタイム／JST想定）
 */
export function buildGoogleCalendarUrl(
  event: ScheduleEvent,
  slot: ConfirmedSlot
): string {
  const start = toCompactDateTime(slot.date, slot.startTime)
  const end = toCompactDateTime(slot.date, slot.endTime)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
    details: event.description || 'ScheduleSync で調整された予定です',
    ctz: 'Asia/Tokyo',
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

/**
 * Appleカレンダー / Outlook 向け .ics コンテンツを生成する
 */
export function buildIcsContent(
  event: ScheduleEvent,
  slot: ConfirmedSlot
): string {
  const start = toCompactDateTime(slot.date, slot.startTime)
  const end = toCompactDateTime(slot.date, slot.endTime)
  const now = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ScheduleSync//JP',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}-${start}@schedulesync`,
    `DTSTAMP:${now}`,
    `DTSTART;TZID=Asia/Tokyo:${start}`,
    `DTEND;TZID=Asia/Tokyo:${end}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description || 'ScheduleSync で調整された予定です')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

export function downloadIcsFile(event: ScheduleEvent, slot: ConfirmedSlot): void {
  const content = buildIcsContent(event, slot)
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${event.title.replace(/[\\/:*?"<>|]/g, '_')}_${slot.date}.ics`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
