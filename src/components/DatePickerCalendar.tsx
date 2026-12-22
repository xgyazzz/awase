import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { toDateString } from '../lib/timeSlots'

interface DatePickerCalendarProps {
  selectedDates: string[]
  onChange: (dates: string[]) => void
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

export function DatePickerCalendar({
  selectedDates,
  onChange,
}: DatePickerCalendarProps) {
  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])
  const todayStr = toDateString(today)

  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [dragMode, setDragMode] = useState<'add' | 'remove' | null>(null)

  const selectedSet = useMemo(() => new Set(selectedDates), [selectedDates])

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1)
    const startOffset = firstDay.getDay()
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()

    const cells: Array<{ dateStr: string; day: number; inMonth: boolean }> = []

    // 前月の埋め草
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth, -i)
      cells.push({ dateStr: toDateString(d), day: d.getDate(), inMonth: false })
    }
    // 当月
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day)
      cells.push({ dateStr: toDateString(d), day, inMonth: true })
    }
    // 次月の埋め草（6行=42マスに揃える）
    let nextDay = 1
    while (cells.length < 42) {
      const d = new Date(viewYear, viewMonth + 1, nextDay++)
      cells.push({ dateStr: toDateString(d), day: d.getDate(), inMonth: false })
    }
    return cells
  }, [viewYear, viewMonth])

  const applyDate = (dateStr: string, mode: 'add' | 'remove') => {
    const next = new Set(selectedDates)
    if (mode === 'add') {
      if (next.size >= 14 && !next.has(dateStr)) return
      next.add(dateStr)
    } else {
      next.delete(dateStr)
    }
    onChange(Array.from(next).sort())
  }

  const handlePointerDown = (dateStr: string) => {
    const mode: 'add' | 'remove' = selectedSet.has(dateStr) ? 'remove' : 'add'
    setDragMode(mode)
    applyDate(dateStr, mode)
  }

  const handlePointerEnter = (dateStr: string) => {
    if (!dragMode) return
    applyDate(dateStr, dragMode)
  }

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
  }

  const selectQuickRange = (daysAhead: number, onlyWeekdays = false) => {
    const picked: string[] = []
    for (let i = 1; i <= daysAhead; i++) {
      const d = new Date(today)
      d.setDate(today.getDate() + i)
      const wd = d.getDay()
      if (onlyWeekdays && (wd === 0 || wd === 6)) continue
      picked.push(toDateString(d))
    }
    onChange(picked)
  }

  return (
    <div
      className="select-none"
      onPointerUp={() => setDragMode(null)}
      onPointerLeave={() => setDragMode(null)}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-900">
          {viewYear}年 {viewMonth + 1}月
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="前の月"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="次の月"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => selectQuickRange(5, false)}
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
        >
          明日から5日間
        </button>
        <button
          type="button"
          onClick={() => selectQuickRange(7, true)}
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
        >
          直近の平日
        </button>
        {selectedDates.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-400 transition hover:text-slate-700"
          >
            クリア
          </button>
        )}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-400">
        {WEEKDAYS.map((w, idx) => (
          <div
            key={w}
            className={
              idx === 0
                ? 'py-1 text-rose-500/80'
                : idx === 6
                  ? 'py-1 text-sky-600/80'
                  : 'py-1'
            }
          >
            {w}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {calendarDays.map(({ dateStr, day, inMonth }) => {
          const isSelected = selectedSet.has(dateStr)
          const isToday = dateStr === todayStr
          return (
            <button
              key={dateStr}
              type="button"
              onPointerDown={() => handlePointerDown(dateStr)}
              onPointerEnter={() => handlePointerEnter(dateStr)}
              className={[
                'relative flex h-9 items-center justify-center rounded-lg text-sm font-medium transition',
                isSelected
                  ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                  : inMonth
                    ? 'text-slate-800 hover:bg-slate-100'
                    : 'text-slate-300 hover:bg-slate-50',
                isToday && !isSelected
                  ? 'ring-1 ring-emerald-500/50 ring-inset'
                  : '',
              ].join(' ')}
            >
              {day}
            </button>
          )
        })}
      </div>

      <p className="mt-2.5 text-xs text-slate-400">
        クリックまたはドラッグで最大14日まで選択できます（現在 {selectedDates.length} 日選択中）
      </p>
    </div>
  )
}
