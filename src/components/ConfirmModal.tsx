import { useState } from 'react'
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  X,
} from 'lucide-react'
import {
  buildAnnouncementText,
  buildGoogleCalendarUrl,
  downloadIcsFile,
} from '../lib/calendar'
import { formatDateShort } from '../lib/timeSlots'
import type { ConfirmedSlot, ScheduleEvent } from '../types/schedule'

interface ConfirmModalProps {
  event: ScheduleEvent
  slot: ConfirmedSlot
  attendees: string[]
  isAlreadyConfirmed: boolean
  onConfirm: (slot: ConfirmedSlot) => Promise<void>
  onUnconfirm?: () => Promise<void>
  onClose: () => void
}

export function ConfirmModal({
  event,
  slot,
  attendees,
  isAlreadyConfirmed,
  onConfirm,
  onUnconfirm,
  onClose,
}: ConfirmModalProps) {
  const [saving, setSaving] = useState(false)
  const [confirmed, setConfirmed] = useState(isAlreadyConfirmed)
  const [copied, setCopied] = useState(false)

  const shareUrl = window.location.href
  const announcement = buildAnnouncementText(event, slot, attendees, shareUrl)
  const googleCalUrl = buildGoogleCalendarUrl(event, slot)

  const handleConfirm = async () => {
    setSaving(true)
    try {
      await onConfirm(slot)
      setConfirmed(true)
    } finally {
      setSaving(false)
    }
  }

  const handleCopyAnnouncement = async () => {
    await navigator.clipboard.writeText(announcement)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {confirmed ? '日程が確定しています' : 'この日程で確定しますか？'}
            </div>
            <h3 className="mt-2 text-xl font-bold text-slate-900">
              {formatDateShort(slot.date)} {slot.startTime}〜{slot.endTime}
            </h3>
            {attendees.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">
                参加可能（{attendees.length}名）：{attendees.join('、')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="閉じる"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 確定ボタン（未確定のとき） */}
        {!confirmed && (
          <div className="mt-5">
            <button
              type="button"
              onClick={handleConfirm}
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? '確定中...' : 'この日時で日程を確定する'}
            </button>
          </div>
        )}

        {/* 連絡文コピー */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              LINE / Slack 用 連絡メッセージ
            </span>
            <button
              type="button"
              onClick={handleCopyAnnouncement}
              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  コピーしました
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  文面をコピー
                </>
              )}
            </button>
          </div>
          <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-sans text-xs leading-relaxed text-slate-700">
            {announcement}
          </pre>
        </div>

        {/* カレンダー一発登録 */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a
            href={googleCalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <CalendarPlus className="h-4 w-4 text-emerald-600" />
            Googleカレンダーに登録
          </a>
          <button
            type="button"
            onClick={() => downloadIcsFile(event, slot)}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-indigo-600" />
            Apple / Outlook (.ics)
          </button>
        </div>

        {/* 確定解除リンク */}
        {confirmed && onUnconfirm && (
          <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={async () => {
                await onUnconfirm()
                setConfirmed(false)
              }}
              className="text-xs font-medium text-slate-400 transition hover:text-rose-600"
            >
              確定を取り消す
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
