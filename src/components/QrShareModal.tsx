import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Check, Copy, Download, QrCode, X } from 'lucide-react'

interface QrShareModalProps {
  title: string
  url: string
  onClose: () => void
}

export function QrShareModal({ title, url, onClose }: QrShareModalProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((res) => {
        if (active) setDataUrl(res)
      })
      .catch(() => {
        if (active) setError('QRコードの生成に失敗しました')
      })

    return () => {
      active = false
    }
  }, [url])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDownloadPng = () => {
    if (!dataUrl) return
    const safeName = title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'schedule'
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = `${safeName}_qr.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              <QrCode className="h-3.5 w-3.5 text-emerald-600" />
              QRコードで共有
            </div>
            <h3 className="mt-2 line-clamp-2 text-base font-bold text-slate-900">
              {title}
            </h3>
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

        {/* QRコード本体 */}
        <div className="mt-4 flex flex-col items-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5">
          {error ? (
            <p className="py-12 text-xs text-rose-600">{error}</p>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt={`${title} の共有QRコード`}
              className="h-56 w-56 rounded-xl bg-white p-2 shadow-xs"
            />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center rounded-xl bg-white text-xs text-slate-400">
              生成中...
            </div>
          )}
          <p className="mt-3 text-center text-xs text-slate-500">
            スマホのカメラで読み取ると、ログイン不要ですぐ予定を塗れます
          </p>
        </div>

        {/* URL表示 */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] break-all text-slate-500">
          {url}
        </div>

        {/* アクションボタン */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                コピー済み
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-400" />
                URLをコピー
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!dataUrl}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            QR画像を保存
          </button>
        </div>
      </div>
    </div>
  )
}
