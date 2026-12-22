import { describe, expect, it } from 'vitest'
import {
  buildAnnouncementText,
  buildGoogleCalendarUrl,
  buildIcsContent,
} from '../calendar'
import type { ConfirmedSlot, ScheduleEvent } from '../../types/schedule'

const event: ScheduleEvent = {
  id: 'ev-cal',
  title: '忘年会',
  description: '渋谷集合',
  dates: ['2026-12-25'],
  startHour: 18,
  endHour: 22,
  createdAt: '2026-12-22T00:00:00Z',
}

const slot: ConfirmedSlot = {
  date: '2026-12-25',
  startTime: '19:00',
  endTime: '21:00',
  confirmedAt: '2026-12-22T12:00:00Z',
}

describe('calendar helpers', () => {
  it('LINE/Slack用の連絡文を生成する', () => {
    const text = buildAnnouncementText(event, slot, ['さとう', 'たなか'])
    expect(text).toContain('「忘年会」の日程が決まりました！')
    expect(text).toContain('12/25(金) 19:00〜21:00')
    expect(text).toContain('参加予定：さとう、たなか')
    expect(text).toContain('メモ：渋谷集合')
  })

  it('Googleカレンダー登録URLを生成する', () => {
    const url = buildGoogleCalendarUrl(event, slot)
    expect(url).toContain('https://calendar.google.com/calendar/render?')
    expect(url).toContain('dates=20261225T190000%2F20261225T210000')
    expect(url).toContain('ctz=Asia%2FTokyo')
  })

  it('iCalendar (.ics) 文字列を生成する', () => {
    const ics = buildIcsContent(event, slot)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART;TZID=Asia/Tokyo:20261225T190000')
    expect(ics).toContain('DTEND;TZID=Asia/Tokyo:20261225T210000')
    expect(ics).toContain('SUMMARY:忘年会')
    expect(ics).toContain('END:VCALENDAR')
  })
})
