import type { SlotKey } from '../types/schedule'

const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'] as const

/** "YYYY-MM-DD" をローカルDateに変換 */
export function parseDateString(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** Date を "YYYY-MM-DD" に変換 */
export function toDateString(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** "12/25(金)" 形式で返す */
export function formatDateShort(dateStr: string): string {
  const d = parseDateString(dateStr)
  const weekday = WEEKDAYS_JA[d.getDay()]
  return `${d.getMonth() + 1}/${d.getDate()}(${weekday})`
}

/** 曜日インデックス (0:日, 6:土) */
export function getWeekdayIndex(dateStr: string): number {
  return parseDateString(dateStr).getDay()
}

/** 開始時〜終了時までの30分刻み時刻リスト ("09:00", "09:30", ...) */
export function generateTimeSlots(startHour: number, endHour: number): string[] {
  const slots: string[] = []
  for (let h = startHour; h < endHour; h++) {
    const hh = String(h).padStart(2, '0')
    slots.push(`${hh}:00`)
    slots.push(`${hh}:30`)
  }
  return slots
}

/** 時刻文字列 "HH:MM" に分を加算した "HH:MM" を返す */
export function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number)
  const total = h * 60 + m + minutes
  const nextH = Math.floor(total / 60)
  const nextM = total % 60
  return `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`
}

export function makeSlotKey(date: string, time: string): SlotKey {
  return `${date}|${time}`
}

export function parseSlotKey(key: SlotKey): { date: string; time: string } {
  const [date, time] = key.split('|')
  return { date, time }
}
