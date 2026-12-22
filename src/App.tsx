import { useEffect, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { CreateEventPage } from './components/CreateEventPage'
import { EventPage } from './components/EventPage'

function parseEventIdFromHash(): string | null {
  const hash = window.location.hash
  const match = hash.match(/^#\/e\/([a-zA-Z0-9_-]+)/)
  return match ? match[1] : null
}

export function App() {
  const [eventId, setEventId] = useState<string | null>(() =>
    parseEventIdFromHash()
  )

  useEffect(() => {
    const onHashChange = () => {
      setEventId(parseEventIdFromHash())
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigateToEvent = (id: string) => {
    window.location.hash = `#/e/${id}`
    setEventId(id)
  }

  const navigateHome = () => {
    window.location.hash = '#/'
    setEventId(null)
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      {/* グローバルナビ */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={navigateHome}
            className="flex items-center gap-2 text-left transition hover:opacity-80"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white shadow-2xs">
              <CalendarDays className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900">
                ScheduleSync
              </div>
              <div className="text-[10px] leading-none text-slate-400">
                ドラッグ日程調整（仮）
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={navigateHome}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            ＋ 新しい調整を作る
          </button>
        </div>
      </header>

      <main>
        {eventId ? (
          <EventPage eventId={eventId} onBackHome={navigateHome} />
        ) : (
          <CreateEventPage onOpenEvent={navigateToEvent} />
        )}
      </main>
    </div>
  )
}

export default App
