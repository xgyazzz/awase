export type SlotStatus = 'ok' | 'maybe'

/** スロットキー形式: "YYYY-MM-DD|HH:MM" (例: "2026-12-25|19:00") */
export type SlotKey = string

export interface ConfirmedSlot {
  date: string // "YYYY-MM-DD"
  startTime: string // "HH:MM"
  endTime: string // "HH:MM"
  confirmedAt: string
}

export interface ScheduleEvent {
  id: string
  title: string
  description: string
  dates: string[] // ソート済み "YYYY-MM-DD"[]
  startHour: number // 0..23
  endHour: number // 1..24
  confirmedSlot?: ConfirmedSlot | null
  createdAt: string
}

export interface ParticipantResponse {
  id: string
  eventId: string
  participantName: string
  /** 選択されたスロットのみ格納（未選択はキーなし） */
  slots: Record<SlotKey, SlotStatus>
  updatedAt: string
}

export interface SlotAggregation {
  key: SlotKey
  date: string
  time: string
  okNames: string[]
  maybeNames: string[]
  ngNames: string[]
  okCount: number
  maybeCount: number
  totalParticipants: number
  /** 必須メンバー全員が条件を満たしているか */
  matchesRequired: boolean
}

export interface RecommendedWindow {
  id: string
  date: string
  startTime: string
  endTime: string
  durationMinutes: number
  slotKeys: SlotKey[]
  /** この連続枠全体を通して○の参加者 */
  allOkNames: string[]
  /** この連続枠全体を通して○または△（うち1つ以上△）の参加者 */
  maybeNames: string[]
  /** この連続枠の一部または全部でNGの参加者 */
  ngNames: string[]
  matchesRequired: boolean
  score: number
}
