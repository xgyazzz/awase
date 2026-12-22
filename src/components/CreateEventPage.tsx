import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Calendar,
  Clock,
  Sparkles,
  CheckCircle2,
} from 'lucide-react'
import {
  createEvent,
  ensureDemoEvent,
  isSupabaseConfigured,
  listRecentLocalEvents,
} from '../lib/storage'
import { formatDateShort, toDateString } from '../lib/timeSlots'
import type { ScheduleEvent } from '../types/schedule'
import { DatePickerCalendar } from './DatePickerCalendar'

interface CreateEventPageProps {
  onOpenEvent: (eventId: string) => void
}

const HOURS = Array.from({ length: 25 }, (_, i) => i)

export function CreateEventPage({ onOpenEvent }: CreateEventPageProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [selectedDates, setSelectedDates] = useState<string[]>(() => {
    const today = new Date()
    const defaults: string[] = []
    for (let i = 1; i <= 5; i++) {
      const d = new Date(today)
      d.setDate(today.getDate() + i)
      defaults.push(toDateString(d))
    }
    return defaults
  })
  const [startHour, setStartHour] = useState(9)
  const [endHour, setEndHour] = useState(22)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recentEvents, setRecentEvents] = useState<ScheduleEvent[]>([])

  useEffect(() => {
    setRecentEvents(listRecentLocalEvents().filter((e) => e.id !== 'demo'))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError('イベント名を入力してください')
      return
    }
    if (selectedDates.length === 0) {
      setError('候補日を1日以上選んでください')
      return
    }
    if (endHour <= startHour) {
      setError('終了時刻は開始時刻より後にしてください')
      return
    }

    try {
      setSubmitting(true)
      const created = await createEvent({
        title,
        description,
        dates: selectedDates,
        startHour,
        endHour,
      })
      onOpenEvent(created.id)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'イベントの作成に失敗しました。もう一度お試しください。'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenDemo = () => {
    ensureDemoEvent()
    onOpenEvent('demo')
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {/* ヘッダー */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {isSupabaseConfigured
              ? 'クラウド同期モード (Supabase)'
              : 'ローカル＆デモモード（Supabase設定で即オンライン共有）'}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            ドラッグで塗って、一番合う時間を見つける
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            ログイン不要。URLを共有して、○と△をスーッと塗るだけで最適な連続枠を自動ピックアップします。
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenDemo}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100/80"
        >
          <Sparkles className="h-4 w-4 text-emerald-600" />
          3秒で試す（デモを見る）
        </button>
      </div>

      {/* メインフォーム */}
      <form
        onSubmit={handleSubmit}
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* 左：基本情報 */}
        <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-6">
          <div>
            <label
              htmlFor="event-title"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              イベント名 <span className="text-rose-500">*</span>
            </label>
            <input
              id="event-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例：忘年会、ゼミMTG、旅行の打ち合わせ"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="event-desc"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              ひとことメモ{' '}
              <span className="text-xs font-normal text-slate-400">任意</span>
            </label>
            <textarea
              id="event-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="例：2時間くらい確保したいです！渋谷周辺かオンライン予定。"
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Clock className="h-4 w-4 text-slate-400" />
              対象の時間帯（30分刻み）
            </label>
            <div className="flex items-center gap-2.5">
              <select
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
              >
                {HOURS.slice(0, 24).map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
              <span className="text-sm text-slate-400">〜</span>
              <select
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
              >
                {HOURS.slice(1).map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 選択中の日付プレビュー */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-500">
              選択中の候補日
            </div>
            {selectedDates.length === 0 ? (
              <p className="text-xs text-slate-400">
                右のカレンダーから日付を選んでください
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selectedDates.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200/80 ring-inset"
                  >
                    {formatDateShort(d)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? '作成中...' : '調整ページを作成してURLを発行'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* 右：カレンダー */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Calendar className="h-4 w-4 text-emerald-600" />
            候補日を選択
          </div>
          <DatePickerCalendar
            selectedDates={selectedDates}
            onChange={setSelectedDates}
          />
        </div>
      </form>

      {/* 最近作成したイベント */}
      {recentEvents.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
            最近このブラウザで作成した調整
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentEvents.slice(0, 6).map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onOpenEvent(ev.id)}
                className="group flex flex-col items-start rounded-xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-emerald-300 hover:shadow-xs"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                    {ev.title}
                  </span>
                  {ev.confirmedSlot && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  )}
                </div>
                <span className="mt-1 text-xs text-slate-400">
                  {ev.dates.length}日間・{String(ev.startHour).padStart(2, '0')}
                  :00〜{String(ev.endHour).padStart(2, '0')}:00
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
