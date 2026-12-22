import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  CalendarCheck2,
  Check,
  Clock,
  Copy,
  Edit3,
  QrCode,
  Save,
  Sparkles,
  Star,
  Users,
} from 'lucide-react'
import {
  aggregateSlots,
  computeRecommendedWindows,
  getHighlightedSlotKeys,
} from '../lib/aggregation'
import {
  fetchEvent,
  fetchResponses,
  saveParticipantResponse,
  updateConfirmedSlot,
} from '../lib/storage'
import {
  addMinutesToTime,
  formatDateShort,
  parseSlotKey,
} from '../lib/timeSlots'
import type {
  ConfirmedSlot,
  ParticipantResponse,
  RecommendedWindow,
  ScheduleEvent,
  SlotKey,
  SlotStatus,
} from '../types/schedule'
import { AvailabilityGrid } from './AvailabilityGrid'
import { ConfirmModal } from './ConfirmModal'
import { HeatmapGrid } from './HeatmapGrid'
import { QrShareModal } from './QrShareModal'

interface EventPageProps {
  eventId: string
  onBackHome: () => void
}

const DURATION_OPTIONS = [
  { minutes: 30, label: '30分' },
  { minutes: 60, label: '1時間' },
  { minutes: 90, label: '1.5時間' },
  { minutes: 120, label: '2時間' },
  { minutes: 180, label: '3時間' },
]

export function EventPage({ eventId, onBackHome }: EventPageProps) {
  const [event, setEvent] = useState<ScheduleEvent | null>(null)
  const [responses, setResponses] = useState<ParticipantResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  // タブ: 集計を見る or 自分の予定を塗る
  const [activeTab, setActiveTab] = useState<'heatmap' | 'edit'>('heatmap')

  // 自分の回答入力用ステート
  const [participantName, setParticipantName] = useState('')
  const [draftSlots, setDraftSlots] = useState<Record<SlotKey, SlotStatus>>({})
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  // 付加価値フィルター（所要時間・必須メンバー）
  const [durationMinutes, setDurationMinutes] = useState(120)
  const [requiredNames, setRequiredNames] = useState<string[]>([])
  const [allowMaybeForRequired, setAllowMaybeForRequired] = useState(false)

  // インタラクション用
  const [inspectedKey, setInspectedKey] = useState<SlotKey | null>(null)
  const [hoveredWindowId, setHoveredWindowId] = useState<string | null>(null)
  const [copiedUrl, setCopiedUrl] = useState(false)
  const [showQrModal, setShowQrModal] = useState(false)

  // 確定モーダル用
  const [modalTarget, setModalTarget] = useState<{
    slot: ConfirmedSlot
    attendees: string[]
    isAlreadyConfirmed: boolean
  } | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [ev, resList] = await Promise.all([
        fetchEvent(eventId),
        fetchResponses(eventId),
      ])
      if (!ev) {
        setNotFound(true)
        return
      }
      setEvent(ev)
      setResponses(resList)
      // まだ誰も回答していない新規イベントなら最初から入力タブを開く
      if (resList.length === 0) {
        setActiveTab('edit')
      }
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    loadData()
  }, [loadData])

  // 集計計算
  const aggregations = useMemo(() => {
    if (!event) return {}
    return aggregateSlots(event, responses, {
      requiredNames,
      allowMaybeForRequired,
    })
  }, [event, responses, requiredNames, allowMaybeForRequired])

  const recommendedWindows = useMemo(() => {
    if (!event) return []
    return computeRecommendedWindows(
      event,
      responses,
      durationMinutes,
      { requiredNames, allowMaybeForRequired },
      8
    )
  }, [event, responses, durationMinutes, requiredNames, allowMaybeForRequired])

  const highlightedKeys = useMemo(
    () => getHighlightedSlotKeys(recommendedWindows, 3),
    [recommendedWindows]
  )

  const hoveredWindowKeys = useMemo(() => {
    if (!hoveredWindowId) return new Set<SlotKey>()
    const found = recommendedWindows.find((w) => w.id === hoveredWindowId)
    return new Set(found?.slotKeys ?? [])
  }, [hoveredWindowId, recommendedWindows])

  const inspectedAgg = inspectedKey ? aggregations[inspectedKey] : null

  const toggleRequired = (name: string) => {
    setRequiredNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    )
  }

  const startEditingParticipant = (res: ParticipantResponse) => {
    setParticipantName(res.participantName)
    setDraftSlots({ ...res.slots })
    setSaveMessage(null)
    setActiveTab('edit')
  }

  const handleSaveResponse = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!event) return
    const trimmed = participantName.trim()
    if (!trimmed) {
      setSaveMessage('名前を入力してください')
      return
    }
    setSaving(true)
    setSaveMessage(null)
    try {
      const saved = await saveParticipantResponse(event.id, trimmed, draftSlots)
      setResponses((prev) => {
        const idx = prev.findIndex(
          (r) => r.participantName === saved.participantName
        )
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = saved
          return next
        }
        return [...prev, saved]
      })
      setSaveMessage('回答を保存しました！')
      setTimeout(() => {
        setActiveTab('heatmap')
      }, 450)
    } finally {
      setSaving(false)
    }
  }

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(window.location.href)
    setCopiedUrl(true)
    setTimeout(() => setCopiedUrl(false), 2000)
  }

  const openConfirmForWindow = (w: RecommendedWindow) => {
    const slot: ConfirmedSlot = {
      date: w.date,
      startTime: w.startTime,
      endTime: w.endTime,
      confirmedAt: new Date().toISOString(),
    }
    const isSame =
      event?.confirmedSlot?.date === slot.date &&
      event?.confirmedSlot?.startTime === slot.startTime &&
      event?.confirmedSlot?.endTime === slot.endTime

    setModalTarget({
      slot,
      attendees: [...w.allOkNames, ...w.maybeNames.map((n) => `${n}(△)`)],
      isAlreadyConfirmed: Boolean(isSame),
    })
  }

  const handleConfirmSlot = async (slot: ConfirmedSlot) => {
    if (!event) return
    await updateConfirmedSlot(event.id, slot)
    setEvent({ ...event, confirmedSlot: slot })
  }

  const handleUnconfirmSlot = async () => {
    if (!event) return
    await updateConfirmedSlot(event.id, null)
    setEvent({ ...event, confirmedSlot: null })
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-400">
        読み込み中...
      </div>
    )
  }

  if (notFound || !event) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h2 className="text-lg font-bold text-slate-900">
          調整ページが見つかりませんでした
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          URLが間違っているか、別ブラウザのローカルデータである可能性があります。
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          新しく調整を作成する
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* 上部バー */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition hover:text-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            新しくイベントを作る
          </button>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {event.title}
          </h1>
          {event.description && (
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              {event.description}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
          >
            {copiedUrl ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                URLをコピーしました
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-400" />
                共有URLをコピー
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
          >
            <QrCode className="h-3.5 w-3.5 text-emerald-600" />
            QRで共有
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveTab(activeTab === 'edit' ? 'heatmap' : 'edit')
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800"
          >
            <Edit3 className="h-3.5 w-3.5" />
            {activeTab === 'edit' ? 'みんなの集計を見る' : '自分の予定を入力'}
          </button>
        </div>
      </div>

      {/* 確定済みバナー */}
      {event.confirmedSlot && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-emerald-700">
                日程が確定しました
              </div>
              <div className="text-base font-bold text-slate-900">
                {formatDateShort(event.confirmedSlot.date)}{' '}
                {event.confirmedSlot.startTime}〜{event.confirmedSlot.endTime}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setModalTarget({
                slot: event.confirmedSlot!,
                attendees: responses.map((r) => r.participantName),
                isAlreadyConfirmed: true,
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 shadow-2xs ring-1 ring-emerald-200 transition hover:bg-emerald-50"
          >
            連絡文コピー・カレンダー登録を開く
          </button>
        </div>
      )}

      {/* メイン2カラム */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* 左メイン（グリッド領域） */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
            {/* タブ切替 */}
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('heatmap')}
                  className={[
                    'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition',
                    activeTab === 'heatmap'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800',
                  ].join(' ')}
                >
                  みんなの集計（{responses.length}人）
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('edit')}
                  className={[
                    'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition',
                    activeTab === 'edit'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800',
                  ].join(' ')}
                >
                  自分の予定を塗る
                </button>
              </div>
            </div>

            {activeTab === 'heatmap' ? (
              <div>
                {/* 所要時間フィルターバー */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
                    <Clock className="h-3.5 w-3.5 text-indigo-600" />
                    必要な長さ：
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {DURATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.minutes}
                        type="button"
                        onClick={() => setDurationMinutes(opt.minutes)}
                        className={[
                          'rounded-lg px-2.5 py-1 text-xs font-semibold transition',
                          durationMinutes === opt.minutes
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'bg-white text-slate-600 hover:bg-indigo-100/60',
                        ].join(' ')}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <HeatmapGrid
                  event={event}
                  aggregations={aggregations}
                  highlightedKeys={highlightedKeys}
                  hoveredWindowKeys={hoveredWindowKeys}
                  inspectedKey={inspectedKey}
                  hasRequiredFilter={requiredNames.length > 0}
                  confirmedSlot={event.confirmedSlot}
                  onInspectSlot={setInspectedKey}
                />
              </div>
            ) : (
              <form onSubmit={handleSaveResponse} className="space-y-4">
                <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="participant-name"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      あなたの名前（同じ名前で再保存すると上書き修正できます）
                    </label>
                    <input
                      id="participant-name"
                      type="text"
                      value={participantName}
                      onChange={(e) => setParticipantName(e.target.value)}
                      placeholder="例：さとう"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? '保存中...' : '回答を保存'}
                  </button>
                </div>

                {saveMessage && (
                  <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    {saveMessage}
                  </div>
                )}

                <AvailabilityGrid
                  event={event}
                  slots={draftSlots}
                  onChange={setDraftSlots}
                />
              </form>
            )}
          </div>
        </div>

        {/* 右サイドバー */}
        <div className="space-y-4 lg:col-span-4">
          {/* 1. おすすめ候補ランキング */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Sparkles className="h-4 w-4 text-indigo-500" />
                おすすめ候補（{DURATION_OPTIONS.find((d) => d.minutes === durationMinutes)?.label}）
              </div>
              {requiredNames.length > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  ★{requiredNames.length}人必須
                </span>
              )}
            </div>

            {recommendedWindows.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-400">
                {responses.length === 0
                  ? 'まだ回答がありません。「自分の予定を塗る」から入力してみてください。'
                  : '条件に合う連続枠がありません。所要時間を短くするか、必須メンバーを緩めてみてください。'}
              </p>
            ) : (
              <div className="space-y-2">
                {recommendedWindows.slice(0, 6).map((w, idx) => (
                  <button
                    key={w.id}
                    type="button"
                    onMouseEnter={() => setHoveredWindowId(w.id)}
                    onMouseLeave={() => setHoveredWindowId(null)}
                    onClick={() => openConfirmForWindow(w)}
                    className="group flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={[
                            'inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold',
                            idx === 0
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-600',
                          ].join(' ')}
                        >
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          {formatDateShort(w.date)} {w.startTime}〜{w.endTime}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 pl-6 text-[11px] text-slate-500">
                        <span className="font-semibold text-emerald-700">
                          ○ {w.allOkNames.length}人
                        </span>
                        {w.maybeNames.length > 0 && (
                          <span className="font-semibold text-amber-600">
                            △ {w.maybeNames.length}人
                          </span>
                        )}
                        {w.ngNames.length > 0 && (
                          <span className="text-slate-400">
                            NG {w.ngNames.length}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 transition group-hover:bg-indigo-600 group-hover:text-white">
                      確定へ
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. 参加者一覧 ＆ 必須メンバー（★）絞り込み */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Users className="h-4 w-4 text-slate-500" />
                参加者（{responses.length}名）
              </div>
              {requiredNames.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRequiredNames([])}
                  className="text-[11px] font-medium text-slate-400 hover:text-slate-700"
                >
                  ★解除
                </button>
              )}
            </div>
            <p className="mb-3 text-[11px] text-slate-400">
              ★をオンにすると、その人たちが全員OKな枠だけで絞り込みます。名前を押すと回答を編集できます。
            </p>

            {responses.length === 0 ? (
              <p className="text-xs text-slate-400">まだ参加者はいません。</p>
            ) : (
              <div className="space-y-1.5">
                {responses.map((res) => {
                  const isReq = requiredNames.includes(res.participantName)
                  return (
                    <div
                      key={res.id}
                      className={[
                        'flex items-center justify-between rounded-xl border px-2.5 py-2 transition',
                        isReq
                          ? 'border-amber-300 bg-amber-50/60'
                          : 'border-slate-100 bg-slate-50/50',
                      ].join(' ')}
                    >
                      <button
                        type="button"
                        onClick={() => startEditingParticipant(res)}
                        className="truncate text-left text-xs font-semibold text-slate-800 hover:text-emerald-700 hover:underline"
                        title="クリックして回答を編集"
                      >
                        {res.participantName}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleRequired(res.participantName)}
                        className={[
                          'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition',
                          isReq
                            ? 'bg-amber-400 text-white shadow-2xs'
                            : 'bg-white text-slate-400 ring-1 ring-slate-200 hover:text-amber-500',
                        ].join(' ')}
                        title="必須メンバーに設定"
                      >
                        <Star
                          className={[
                            'h-3 w-3',
                            isReq ? 'fill-white' : '',
                          ].join(' ')}
                        />
                        必須
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            {requiredNames.length > 0 && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={allowMaybeForRequired}
                  onChange={(e) => setAllowMaybeForRequired(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                必須メンバーの「△（調整可）」も候補に含める
              </label>
            )}
          </div>

          {/* 3. ホバー／タップ中スロットの詳細 */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="mb-2 text-xs font-bold text-slate-700">
              時間帯の詳細
            </div>
            {inspectedAgg ? (
              <div className="space-y-2.5">
                <div className="text-sm font-bold text-slate-900">
                  {formatDateShort(parseSlotKey(inspectedAgg.key).date)}{' '}
                  {inspectedAgg.time}〜{addMinutesToTime(inspectedAgg.time, 30)}
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-emerald-700">
                    ○ 行ける（{inspectedAgg.okNames.length}）
                  </div>
                  <div className="mt-0.5 text-xs text-slate-700">
                    {inspectedAgg.okNames.length > 0
                      ? inspectedAgg.okNames.join('、')
                      : 'なし'}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-amber-600">
                    △ 調整可（{inspectedAgg.maybeNames.length}）
                  </div>
                  <div className="mt-0.5 text-xs text-slate-700">
                    {inspectedAgg.maybeNames.length > 0
                      ? inspectedAgg.maybeNames.join('、')
                      : 'なし'}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    NG / 未入力（{inspectedAgg.ngNames.length}）
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {inspectedAgg.ngNames.length > 0
                      ? inspectedAgg.ngNames.join('、')
                      : 'なし'}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                集計表のマスにカーソルを合わせるかタップすると、その時間の○・△・NGメンバーがここに表示されます。
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ワンクリック確定モーダル */}
      {modalTarget && (
        <ConfirmModal
          event={event}
          slot={modalTarget.slot}
          attendees={modalTarget.attendees}
          isAlreadyConfirmed={modalTarget.isAlreadyConfirmed}
          onConfirm={handleConfirmSlot}
          onUnconfirm={handleUnconfirmSlot}
          onClose={() => setModalTarget(null)}
        />
      )}

      {/* QRコード共有モーダル */}
      {showQrModal && (
        <QrShareModal
          title={event.title}
          url={window.location.href}
          onClose={() => setShowQrModal(false)}
        />
      )}
    </div>
  )
}
