import { useMemo } from 'react'
import {
  formatDateShort,
  generateTimeSlots,
  getWeekdayIndex,
  makeSlotKey,
} from '../lib/timeSlots'
import type {
  ConfirmedSlot,
  ScheduleEvent,
  SlotAggregation,
  SlotKey,
} from '../types/schedule'

interface HeatmapGridProps {
  event: ScheduleEvent
  aggregations: Record<SlotKey, SlotAggregation>
  highlightedKeys: Set<SlotKey>
  hoveredWindowKeys: Set<SlotKey>
  inspectedKey: SlotKey | null
  hasRequiredFilter: boolean
  confirmedSlot?: ConfirmedSlot | null
  onInspectSlot: (key: SlotKey) => void
}

function getHeatmapCellStyle(
  agg: SlotAggregation | undefined,
  hasRequiredFilter: boolean
): string {
  if (!agg || agg.totalParticipants === 0) {
    return 'bg-white'
  }
  if (hasRequiredFilter && !agg.matchesRequired) {
    return 'bg-slate-50/80 opacity-45'
  }
  const total = agg.totalParticipants
  const okRatio = agg.okCount / total
  const anyCount = agg.okCount + agg.maybeCount

  if (anyCount === 0) return 'bg-white'

  // ○が0で△のみの場合
  if (agg.okCount === 0 && agg.maybeCount > 0) {
    return 'slot-maybe-pattern'
  }

  // ○の割合で洗練されたエメラルドの段階をつける
  if (okRatio >= 0.95) return 'bg-emerald-600 text-white'
  if (okRatio >= 0.7) return 'bg-emerald-500 text-white'
  if (okRatio >= 0.45) return 'bg-emerald-300 text-emerald-950'
  return 'bg-emerald-100 text-emerald-900'
}

export function HeatmapGrid({
  event,
  aggregations,
  highlightedKeys,
  hoveredWindowKeys,
  inspectedKey,
  hasRequiredFilter,
  confirmedSlot,
  onInspectSlot,
}: HeatmapGridProps) {
  const times = useMemo(
    () => generateTimeSlots(event.startHour, event.endHour),
    [event.startHour, event.endHour]
  )

  const confirmedKeys = useMemo(() => {
    const set = new Set<SlotKey>()
    if (!confirmedSlot) return set
    for (const t of times) {
      if (t >= confirmedSlot.startTime && t < confirmedSlot.endTime) {
        set.add(makeSlotKey(confirmedSlot.date, t))
      }
    }
    return set
  }, [confirmedSlot, times])

  return (
    <div>
      {/* 凡例 */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs border border-slate-200 bg-white" />
            0人
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-emerald-200" />
            一部OK
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-emerald-600" />
            全員OK
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="slot-maybe-pattern h-3 w-3 rounded-xs border border-amber-300" />
            △のみ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-emerald-500 ring-2 ring-indigo-500 ring-offset-1" />
            おすすめ連続枠
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          マスにカーソル/タップで参加者を表示
        </span>
      </div>

      {/* グリッド本体 */}
      <div className="thin-scrollbar overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <div
          className="inline-grid min-w-full select-none"
          style={{
            gridTemplateColumns: `56px repeat(${event.dates.length}, minmax(72px, 1fr))`,
          }}
        >
          {/* ヘッダー */}
          <div className="sticky left-0 z-10 border-b border-r border-slate-200 bg-slate-50/90 px-2 py-2.5 text-center text-[11px] font-medium text-slate-400">
            時間
          </div>
          {event.dates.map((date) => {
            const wd = getWeekdayIndex(date)
            return (
              <div
                key={date}
                className={[
                  'border-b border-r border-slate-200/80 bg-slate-50/90 px-2 py-2.5 text-center text-xs font-semibold last:border-r-0',
                  wd === 0
                    ? 'text-rose-600'
                    : wd === 6
                      ? 'text-sky-600'
                      : 'text-slate-700',
                ].join(' ')}
              >
                {formatDateShort(date)}
              </div>
            )
          })}

          {/* 行 */}
          {times.map((time) => {
            const isHourStart = time.endsWith(':00')
            return (
              <div key={time} className="contents">
                <div
                  className={[
                    'sticky left-0 z-10 flex items-start justify-end border-r border-slate-200 bg-white pr-2 text-[11px] font-medium text-slate-400',
                    isHourStart
                      ? 'border-t border-t-slate-200/90 pt-0.5'
                      : 'border-t border-t-slate-100',
                  ].join(' ')}
                >
                  {isHourStart ? time : ''}
                </div>

                {event.dates.map((date) => {
                  const key = makeSlotKey(date, time)
                  const agg = aggregations[key]
                  const isHighlighted = highlightedKeys.has(key)
                  const isHoveredWindow = hoveredWindowKeys.has(key)
                  const isInspected = inspectedKey === key
                  const isConfirmed = confirmedKeys.has(key)
                  const colorClass = getHeatmapCellStyle(agg, hasRequiredFilter)

                  return (
                    <button
                      key={key}
                      type="button"
                      onMouseEnter={() => onInspectSlot(key)}
                      onClick={() => onInspectSlot(key)}
                      className={[
                        'relative flex h-7 items-center justify-center border-r border-slate-100/80 text-[10px] font-semibold transition last:border-r-0',
                        isHourStart
                          ? 'border-t border-t-slate-200/80'
                          : 'border-t border-t-dashed border-t-slate-100/80',
                        colorClass,
                        isConfirmed
                          ? 'z-10 ring-2 ring-slate-900 ring-inset'
                          : isHoveredWindow
                            ? 'z-10 ring-2 ring-indigo-500 ring-inset'
                            : isInspected
                              ? 'z-10 ring-2 ring-slate-700/70 ring-inset'
                              : '',
                      ].join(' ')}
                    >
                      {/* 所要時間フィルターでヒットしたおすすめ連続枠の左アクセント */}
                      {isHighlighted && !isConfirmed && (
                        <span className="pointer-events-none absolute top-0 bottom-0 left-0 w-1 bg-indigo-500" />
                      )}

                      {/* 人数バッジ（0人なら非表示） */}
                      {agg &&
                        agg.okCount + agg.maybeCount > 0 &&
                        (!hasRequiredFilter || agg.matchesRequired) && (
                          <span className="leading-none">
                            {agg.okCount > 0 ? agg.okCount : ''}
                            {agg.maybeCount > 0 && (
                              <span className="opacity-75">
                                {agg.okCount > 0 ? `+${agg.maybeCount}` : `△${agg.maybeCount}`}
                              </span>
                            )}
                          </span>
                        )}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
