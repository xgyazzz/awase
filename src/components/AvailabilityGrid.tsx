import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eraser, Hand, MousePointerClick, Trash2 } from 'lucide-react'
import {
  formatDateShort,
  generateTimeSlots,
  getWeekdayIndex,
  makeSlotKey,
} from '../lib/timeSlots'
import type { ScheduleEvent, SlotKey, SlotStatus } from '../types/schedule'

type BrushMode = 'ok' | 'maybe' | 'erase'

interface AvailabilityGridProps {
  event: ScheduleEvent
  slots: Record<SlotKey, SlotStatus>
  onChange: (nextSlots: Record<SlotKey, SlotStatus>) => void
}

interface DragState {
  startDateIdx: number
  startTimeIdx: number
  endDateIdx: number
  endTimeIdx: number
  effectiveAction: BrushMode
}

export function AvailabilityGrid({
  event,
  slots,
  onChange,
}: AvailabilityGridProps) {
  const times = useMemo(
    () => generateTimeSlots(event.startHour, event.endHour),
    [event.startHour, event.endHour]
  )

  const [brush, setBrush] = useState<BrushMode>('ok')
  const [touchPaintMode, setTouchPaintMode] = useState(true)
  const [drag, setDrag] = useState<DragState | null>(null)
  const dragRef = useRef<DragState | null>(null)

  const computeRectKeys = useCallback(
    (d: DragState): SlotKey[] => {
      const minD = Math.min(d.startDateIdx, d.endDateIdx)
      const maxD = Math.max(d.startDateIdx, d.endDateIdx)
      const minT = Math.min(d.startTimeIdx, d.endTimeIdx)
      const maxT = Math.max(d.startTimeIdx, d.endTimeIdx)
      const keys: SlotKey[] = []
      for (let di = minD; di <= maxD; di++) {
        for (let ti = minT; ti <= maxT; ti++) {
          keys.push(makeSlotKey(event.dates[di], times[ti]))
        }
      }
      return keys
    },
    [event.dates, times]
  )

  const commitDrag = useCallback(() => {
    const current = dragRef.current
    if (!current) return
    const keys = computeRectKeys(current)
    const next = { ...slots }
    for (const k of keys) {
      if (current.effectiveAction === 'erase') {
        delete next[k]
      } else {
        next[k] = current.effectiveAction
      }
    }
    dragRef.current = null
    setDrag(null)
    onChange(next)
  }, [computeRectKeys, onChange, slots])

  useEffect(() => {
    const handleGlobalUp = () => {
      if (dragRef.current) {
        commitDrag()
      }
    }
    window.addEventListener('pointerup', handleGlobalUp)
    window.addEventListener('touchend', handleGlobalUp)
    return () => {
      window.removeEventListener('pointerup', handleGlobalUp)
      window.removeEventListener('touchend', handleGlobalUp)
    }
  }, [commitDrag])

  const startDrag = (dateIdx: number, timeIdx: number) => {
    const key = makeSlotKey(event.dates[dateIdx], times[timeIdx])
    const existing = slots[key]
    // 同じ状態のマスからドラッグ開始したら自動で解除モードにする（直感操作）
    let effectiveAction: BrushMode = brush
    if (brush !== 'erase' && existing === brush) {
      effectiveAction = 'erase'
    }
    const nextDrag: DragState = {
      startDateIdx: dateIdx,
      startTimeIdx: timeIdx,
      endDateIdx: dateIdx,
      endTimeIdx: timeIdx,
      effectiveAction,
    }
    dragRef.current = nextDrag
    setDrag(nextDrag)
  }

  const updateDrag = (dateIdx: number, timeIdx: number) => {
    if (!dragRef.current) return
    if (
      dragRef.current.endDateIdx === dateIdx &&
      dragRef.current.endTimeIdx === timeIdx
    ) {
      return
    }
    const nextDrag: DragState = {
      ...dragRef.current,
      endDateIdx: dateIdx,
      endTimeIdx: timeIdx,
    }
    dragRef.current = nextDrag
    setDrag(nextDrag)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchPaintMode || !dragRef.current) return
    const touch = e.touches[0]
    if (!touch) return
    const el = document.elementFromPoint(touch.clientX, touch.clientY)
    const cell = el?.closest('[data-slot-cell]') as HTMLElement | null
    if (!cell) return
    const di = Number(cell.dataset.di)
    const ti = Number(cell.dataset.ti)
    if (!Number.isNaN(di) && !Number.isNaN(ti)) {
      updateDrag(di, ti)
    }
  }

  const previewKeys = useMemo(() => {
    if (!drag) return new Set<SlotKey>()
    return new Set(computeRectKeys(drag))
  }, [drag, computeRectKeys])

  const getVisualStatus = (key: SlotKey): SlotStatus | null => {
    if (drag && previewKeys.has(key)) {
      return drag.effectiveAction === 'erase' ? null : drag.effectiveAction
    }
    return slots[key] ?? null
  }

  const selectedCount = Object.keys(slots).length

  return (
    <div>
      {/* ツールバー */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
          <button
            type="button"
            onClick={() => setBrush('ok')}
            className={[
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
              brush === 'ok'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900',
            ].join(' ')}
          >
            <span
              className={[
                'h-2.5 w-2.5 rounded-full',
                brush === 'ok' ? 'bg-white' : 'bg-emerald-500',
              ].join(' ')}
            />
            ○ 行ける
          </button>
          <button
            type="button"
            onClick={() => setBrush('maybe')}
            className={[
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
              brush === 'maybe'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900',
            ].join(' ')}
          >
            <span
              className={[
                'h-2.5 w-2.5 rounded-full',
                brush === 'maybe' ? 'bg-white' : 'bg-amber-400',
              ].join(' ')}
            />
            △ 調整可
          </button>
          <button
            type="button"
            onClick={() => setBrush('erase')}
            className={[
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
              brush === 'erase'
                ? 'bg-slate-800 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900',
            ].join(' ')}
          >
            <Eraser className="h-3.5 w-3.5" />
            消す
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* スマホ向け：塗る / スクロール切替 */}
          <button
            type="button"
            onClick={() => setTouchPaintMode((v) => !v)}
            className={[
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition sm:hidden',
              touchPaintMode
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-600',
            ].join(' ')}
          >
            {touchPaintMode ? (
              <>
                <MousePointerClick className="h-3.5 w-3.5" />
                指で塗る中
              </>
            ) : (
              <>
                <Hand className="h-3.5 w-3.5" />
                スクロール中
              </>
            )}
          </button>

          {selectedCount > 0 && (
            <button
              type="button"
              onClick={() => onChange({})}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              全クリア
            </button>
          )}
        </div>
      </div>

      {/* ドラッググリッド本体 */}
      <div
        className="thin-scrollbar overflow-x-auto rounded-xl border border-slate-200 bg-white"
        onTouchMove={handleTouchMove}
      >
        <div
          className={[
            'inline-grid min-w-full select-none',
            touchPaintMode ? 'touch-none sm:touch-auto' : 'touch-auto',
          ].join(' ')}
          style={{
            gridTemplateColumns: `56px repeat(${event.dates.length}, minmax(72px, 1fr))`,
          }}
        >
          {/* 日付ヘッダー行 */}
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

          {/* 時間スロット行 */}
          {times.map((time, timeIdx) => {
            const isHourStart = time.endsWith(':00')
            return (
              <div key={time} className="contents">
                {/* 時刻ラベル */}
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

                {/* 各日のセル */}
                {event.dates.map((date, dateIdx) => {
                  const key = makeSlotKey(date, time)
                  const visual = getVisualStatus(key)
                  const isPreviewing = drag && previewKeys.has(key)

                  return (
                    <div
                      key={key}
                      data-slot-cell="true"
                      data-di={dateIdx}
                      data-ti={timeIdx}
                      onPointerDown={(e) => {
                        if (e.pointerType === 'touch' && !touchPaintMode) return
                        e.preventDefault()
                        startDrag(dateIdx, timeIdx)
                      }}
                      onPointerEnter={() => updateDrag(dateIdx, timeIdx)}
                      className={[
                        'h-7 cursor-pointer border-r border-slate-100 transition-colors last:border-r-0',
                        isHourStart
                          ? 'border-t border-t-slate-200/90'
                          : 'border-t border-t-dashed border-t-slate-100',
                        visual === 'ok'
                          ? 'bg-emerald-500/85 hover:bg-emerald-500'
                          : visual === 'maybe'
                            ? 'slot-maybe-pattern hover:bg-amber-200/80'
                            : 'bg-white hover:bg-slate-50',
                        isPreviewing
                          ? 'ring-1 ring-slate-900/20 ring-inset'
                          : '',
                      ].join(' ')}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      <p className="mt-2 text-xs text-slate-400">
        クリック＆ドラッグで範囲を一気に塗れます。塗った場所からドラッグするとそのまま解除できます。
      </p>
    </div>
  )
}
