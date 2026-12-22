import { describe, expect, it } from 'vitest'
import {
  aggregateSlots,
  computeRecommendedWindows,
  getHighlightedSlotKeys,
} from '../aggregation'
import type { ParticipantResponse, ScheduleEvent } from '../../types/schedule'

const baseEvent: ScheduleEvent = {
  id: 'ev-1',
  title: 'テスト会議',
  description: '',
  dates: ['2026-12-25', '2026-12-26'],
  startHour: 19,
  endHour: 21,
  createdAt: '2026-12-22T00:00:00Z',
}

const sampleResponses: ParticipantResponse[] = [
  {
    id: 'r1',
    eventId: 'ev-1',
    participantName: 'さとう',
    slots: {
      '2026-12-25|19:00': 'ok',
      '2026-12-25|19:30': 'ok',
      '2026-12-25|20:00': 'ok',
      '2026-12-25|20:30': 'ok',
      '2026-12-26|19:00': 'maybe',
      '2026-12-26|19:30': 'maybe',
    },
    updatedAt: '2026-12-22T00:00:00Z',
  },
  {
    id: 'r2',
    eventId: 'ev-1',
    participantName: 'たなか',
    slots: {
      '2026-12-25|19:00': 'ok',
      '2026-12-25|19:30': 'ok',
      '2026-12-25|20:00': 'maybe',
      '2026-12-26|19:00': 'ok',
      '2026-12-26|19:30': 'ok',
    },
    updatedAt: '2026-12-22T00:00:00Z',
  },
  {
    id: 'r3',
    eventId: 'ev-1',
    participantName: 'すずき',
    slots: {
      '2026-12-25|19:30': 'ok',
      '2026-12-25|20:00': 'ok',
      '2026-12-25|20:30': 'ok',
    },
    updatedAt: '2026-12-22T00:00:00Z',
  },
]

describe('aggregateSlots', () => {
  it('各スロットの ○ / △ / NG を正しく集計する', () => {
    const agg = aggregateSlots(baseEvent, sampleResponses)
    const slot = agg['2026-12-25|20:00']
    expect(slot.okNames).toEqual(['さとう', 'すずき'])
    expect(slot.maybeNames).toEqual(['たなか'])
    expect(slot.ngNames).toEqual([])
    expect(slot.okCount).toBe(2)
    expect(slot.maybeCount).toBe(1)
  })

  it('必須メンバー（★）条件を厳密に判定する', () => {
    const strict = aggregateSlots(baseEvent, sampleResponses, {
      requiredNames: ['たなか'],
      allowMaybeForRequired: false,
    })
    expect(strict['2026-12-25|19:00'].matchesRequired).toBe(true)
    expect(strict['2026-12-25|20:00'].matchesRequired).toBe(false)

    const lenient = aggregateSlots(baseEvent, sampleResponses, {
      requiredNames: ['たなか'],
      allowMaybeForRequired: true,
    })
    expect(lenient['2026-12-25|20:00'].matchesRequired).toBe(true)
  })
})

describe('computeRecommendedWindows', () => {
  it('指定した所要時間（60分）の連続枠をスコア順に返す', () => {
    const windows = computeRecommendedWindows(baseEvent, sampleResponses, 60)
    expect(windows.length).toBeGreaterThan(0)
    // 19:30〜20:30 は さとう(○), すずき(○), たなか(△) でスコア 240
    // 19:00〜20:00 は さとう(○), たなか(○) でスコア 200
    expect(windows[0].date).toBe('2026-12-25')
    expect(windows[0].startTime).toBe('19:30')
    expect(windows[0].endTime).toBe('20:30')
    expect(windows[0].allOkNames).toEqual(['さとう', 'すずき'])
    expect(windows[0].maybeNames).toEqual(['たなか'])
  })

  it('必須メンバー絞り込みで条件外の枠を除外する', () => {
    const windows = computeRecommendedWindows(baseEvent, sampleResponses, 60, {
      requiredNames: ['たなか'],
      allowMaybeForRequired: false,
    })
    // たなかが60分連続○なのは 12/25 19:00-20:00 と 12/26 19:00-20:00
    expect(windows.map((w) => `${w.date}|${w.startTime}`)).toEqual([
      '2026-12-25|19:00',
      '2026-12-26|19:00',
    ])
  })

  it('ハイライト対象スロット集合を生成できる', () => {
    const windows = computeRecommendedWindows(baseEvent, sampleResponses, 60)
    const keys = getHighlightedSlotKeys(windows, 1)
    expect(keys.has('2026-12-25|19:30')).toBe(true)
    expect(keys.has('2026-12-25|20:00')).toBe(true)
  })
})
