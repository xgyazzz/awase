import type {
  ParticipantResponse,
  RecommendedWindow,
  ScheduleEvent,
  SlotAggregation,
  SlotKey,
} from '../types/schedule'
import { addMinutesToTime, generateTimeSlots, makeSlotKey } from './timeSlots'

export interface AggregationOptions {
  /** 必須メンバー（★）の名前リスト */
  requiredNames: string[]
  /** 必須メンバーの判定で△も許容するか（デフォルト: false = ○のみ） */
  allowMaybeForRequired?: boolean
}

/**
 * 各30分スロットの集計マップを生成する
 */
export function aggregateSlots(
  event: ScheduleEvent,
  responses: ParticipantResponse[],
  options: AggregationOptions = { requiredNames: [] }
): Record<SlotKey, SlotAggregation> {
  const times = generateTimeSlots(event.startHour, event.endHour)
  const requiredSet = new Set(options.requiredNames)
  const allowMaybe = options.allowMaybeForRequired ?? false
  const result: Record<SlotKey, SlotAggregation> = {}

  for (const date of event.dates) {
    for (const time of times) {
      const key = makeSlotKey(date, time)
      const okNames: string[] = []
      const maybeNames: string[] = []
      const ngNames: string[] = []

      for (const res of responses) {
        const status = res.slots[key]
        if (status === 'ok') {
          okNames.push(res.participantName)
        } else if (status === 'maybe') {
          maybeNames.push(res.participantName)
        } else {
          ngNames.push(res.participantName)
        }
      }

      let matchesRequired = true
      if (requiredSet.size > 0) {
        const okSet = new Set(okNames)
        const maybeSet = new Set(maybeNames)
        for (const reqName of requiredSet) {
          const isOk = okSet.has(reqName)
          const isMaybe = maybeSet.has(reqName)
          if (!isOk && !(allowMaybe && isMaybe)) {
            matchesRequired = false
            break
          }
        }
      }

      result[key] = {
        key,
        date,
        time,
        okNames,
        maybeNames,
        ngNames,
        okCount: okNames.length,
        maybeCount: maybeNames.length,
        totalParticipants: responses.length,
        matchesRequired,
      }
    }
  }

  return result
}

/**
 * 所要時間（分）と必須メンバー条件に基づいて、連続して集まれるおすすめ候補をランキング算出する
 */
export function computeRecommendedWindows(
  event: ScheduleEvent,
  responses: ParticipantResponse[],
  durationMinutes: number,
  options: AggregationOptions = { requiredNames: [] },
  limit = 10
): RecommendedWindow[] {
  if (responses.length === 0) return []

  const times = generateTimeSlots(event.startHour, event.endHour)
  const slotsNeeded = Math.max(1, Math.round(durationMinutes / 30))
  const requiredSet = new Set(options.requiredNames)
  const allowMaybe = options.allowMaybeForRequired ?? false
  const candidates: RecommendedWindow[] = []

  for (const date of event.dates) {
    for (let i = 0; i <= times.length - slotsNeeded; i++) {
      const windowTimes = times.slice(i, i + slotsNeeded)
      const slotKeys = windowTimes.map((t) => makeSlotKey(date, t))

      const allOkNames: string[] = []
      const maybeNames: string[] = []
      const ngNames: string[] = []

      for (const res of responses) {
        let hasNg = false
        let hasMaybe = false
        for (const key of slotKeys) {
          const st = res.slots[key]
          if (!st) {
            hasNg = true
            break
          }
          if (st === 'maybe') {
            hasMaybe = true
          }
        }
        if (hasNg) {
          ngNames.push(res.participantName)
        } else if (hasMaybe) {
          maybeNames.push(res.participantName)
        } else {
          allOkNames.push(res.participantName)
        }
      }

      // 誰も参加できない枠は除外
      if (allOkNames.length === 0 && maybeNames.length === 0) continue

      let matchesRequired = true
      if (requiredSet.size > 0) {
        const okSet = new Set(allOkNames)
        const maybeSet = new Set(maybeNames)
        for (const reqName of requiredSet) {
          if (!okSet.has(reqName) && !(allowMaybe && maybeSet.has(reqName))) {
            matchesRequired = false
            break
          }
        }
      }

      if (!matchesRequired) continue

      // スコア計算：○を100点、△を40点として優先順位づけ
      const score = allOkNames.length * 100 + maybeNames.length * 40

      const startTime = windowTimes[0]
      const endTime = addMinutesToTime(windowTimes[windowTimes.length - 1], 30)

      candidates.push({
        id: `${date}|${startTime}-${endTime}`,
        date,
        startTime,
        endTime,
        durationMinutes: slotsNeeded * 30,
        slotKeys,
        allOkNames,
        maybeNames,
        ngNames,
        matchesRequired,
        score,
      })
    }
  }

  // スコア降順、同スコアなら日付・時刻昇順
  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (b.allOkNames.length !== a.allOkNames.length) {
      return b.allOkNames.length - a.allOkNames.length
    }
    if (a.date !== b.date) return a.date.localeCompare(b.date)
    return a.startTime.localeCompare(b.startTime)
  })

  return candidates.slice(0, limit)
}

/**
 * 所要時間フィルターで「ベスト水準の連続枠」に含まれるスロットキー集合を返す
 * （グリッド上でのハイライト表示用）
 */
export function getHighlightedSlotKeys(
  windows: RecommendedWindow[],
  topN = 3
): Set<SlotKey> {
  const set = new Set<SlotKey>()
  if (windows.length === 0) return set
  const topScore = windows[0].score
  // 最高スコアと同じ枠、または上位 topN 件をハイライト
  for (let i = 0; i < windows.length; i++) {
    const w = windows[i]
    if (i < topN || w.score === topScore) {
      for (const k of w.slotKeys) {
        set.add(k)
      }
    }
  }
  return set
}
