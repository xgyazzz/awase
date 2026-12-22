import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type {
  ConfirmedSlot,
  ParticipantResponse,
  ScheduleEvent,
  SlotStatus,
} from '../types/schedule'
import { toDateString } from './timeSlots'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

let supabaseClient: SupabaseClient | null = null
function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null
  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl!, supabaseAnonKey!)
  }
  return supabaseClient
}

const LOCAL_EVENTS_KEY = 'schedulesync_events_v1'
const LOCAL_RESPONSES_KEY = 'schedulesync_responses_v1'

function generateShortId(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  let id = ''
  for (let i = 0; i < 8; i++) {
    id += chars[Math.floor(Math.random() * chars.length)]
  }
  return id
}

function readLocalEvents(): Record<string, ScheduleEvent> {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, ScheduleEvent>) : {}
  } catch {
    return {}
  }
}

function writeLocalEvents(events: Record<string, ScheduleEvent>): void {
  localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(events))
}

function readLocalResponses(): Record<string, ParticipantResponse[]> {
  try {
    const raw = localStorage.getItem(LOCAL_RESPONSES_KEY)
    return raw ? (JSON.parse(raw) as Record<string, ParticipantResponse[]>) : {}
  } catch {
    return {}
  }
}

function writeLocalResponses(
  map: Record<string, ParticipantResponse[]>
): void {
  localStorage.setItem(LOCAL_RESPONSES_KEY, JSON.stringify(map))
}

/** 3秒で触れるデモイベント（初回アクセス時に自動シード） */
export function ensureDemoEvent(): ScheduleEvent {
  const events = readLocalEvents()
  if (events['demo']) return events['demo']

  const today = new Date()
  const dates: string[] = []
  for (let i = 1; i <= 5; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    dates.push(toDateString(d))
  }

  const demoEvent: ScheduleEvent = {
    id: 'demo',
    title: '忘年会・キックオフMTGの日程調整（デモ）',
    description:
      '2時間くらい確保できる枠を探しています！行けるところは○、調整できそうなところは△で塗ってください。',
    dates,
    startHour: 10,
    endHour: 22,
    confirmedSlot: null,
    createdAt: new Date().toISOString(),
  }

  events['demo'] = demoEvent
  writeLocalEvents(events)

  const [d0, d1, d2, d3, d4] = dates
  const paintRange = (
    date: string,
    startH: number,
    endH: number,
    status: SlotStatus
  ): Record<string, SlotStatus> => {
    const out: Record<string, SlotStatus> = {}
    for (let h = startH; h < endH; h++) {
      const hh = String(h).padStart(2, '0')
      out[`${date}|${hh}:00`] = status
      out[`${date}|${hh}:30`] = status
    }
    return out
  }

  const demoResponses: ParticipantResponse[] = [
    {
      id: 'demo-1',
      eventId: 'demo',
      participantName: 'さとう（幹事）',
      slots: {
        ...paintRange(d0, 18, 22, 'ok'),
        ...paintRange(d1, 13, 17, 'ok'),
        ...paintRange(d1, 19, 22, 'ok'),
        ...paintRange(d2, 19, 22, 'ok'),
        ...paintRange(d3, 18, 21, 'maybe'),
        ...paintRange(d4, 14, 20, 'ok'),
      },
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'demo-2',
      eventId: 'demo',
      participantName: 'たなか',
      slots: {
        ...paintRange(d0, 19, 22, 'maybe'),
        ...paintRange(d1, 14, 17, 'ok'),
        ...paintRange(d1, 19, 22, 'ok'),
        ...paintRange(d2, 18, 21, 'ok'),
        ...paintRange(d4, 15, 19, 'ok'),
      },
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'demo-3',
      eventId: 'demo',
      participantName: 'すずき',
      slots: {
        ...paintRange(d1, 19, 22, 'ok'),
        ...paintRange(d2, 19, 22, 'maybe'),
        ...paintRange(d3, 18, 22, 'ok'),
        ...paintRange(d4, 14, 18, 'ok'),
      },
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'demo-4',
      eventId: 'demo',
      participantName: 'やまだ',
      slots: {
        ...paintRange(d0, 18, 21, 'ok'),
        ...paintRange(d1, 19, 21, 'ok'),
        ...paintRange(d1, 21, 22, 'maybe'),
        ...paintRange(d4, 15, 18, 'maybe'),
      },
      updatedAt: new Date().toISOString(),
    },
  ]

  const allResponses = readLocalResponses()
  allResponses['demo'] = demoResponses
  writeLocalResponses(allResponses)

  return demoEvent
}

export async function createEvent(input: {
  title: string
  description: string
  dates: string[]
  startHour: number
  endHour: number
}): Promise<ScheduleEvent> {
  const sortedDates = [...new Set(input.dates)].sort()
  const event: ScheduleEvent = {
    id: generateShortId(),
    title: input.title.trim(),
    description: input.description.trim(),
    dates: sortedDates,
    startHour: input.startHour,
    endHour: input.endHour,
    confirmedSlot: null,
    createdAt: new Date().toISOString(),
  }

  const sb = getSupabase()
  if (sb) {
    const { error } = await sb.from('events').insert({
      id: event.id,
      title: event.title,
      description: event.description,
      dates: event.dates,
      start_hour: event.startHour,
      end_hour: event.endHour,
      confirmed_slot: null,
      created_at: event.createdAt,
    })
    if (error) throw error
    return event
  }

  const events = readLocalEvents()
  events[event.id] = event
  writeLocalEvents(events)
  return event
}

export async function fetchEvent(eventId: string): Promise<ScheduleEvent | null> {
  if (eventId === 'demo') {
    return ensureDemoEvent()
  }

  const sb = getSupabase()
  if (sb) {
    const { data, error } = await sb
      .from('events')
      .select('*')
      .eq('id', eventId)
      .maybeSingle()
    if (error) throw error
    if (!data) return null
    return {
      id: data.id,
      title: data.title,
      description: data.description ?? '',
      dates: data.dates,
      startHour: data.start_hour,
      endHour: data.end_hour,
      confirmedSlot: data.confirmed_slot ?? null,
      createdAt: data.created_at,
    }
  }

  const events = readLocalEvents()
  return events[eventId] ?? null
}

export async function fetchResponses(
  eventId: string
): Promise<ParticipantResponse[]> {
  if (eventId === 'demo') {
    ensureDemoEvent()
    const map = readLocalResponses()
    return map['demo'] ?? []
  }

  const sb = getSupabase()
  if (sb) {
    const { data, error } = await sb
      .from('responses')
      .select('*')
      .eq('event_id', eventId)
      .order('updated_at', { ascending: true })
    if (error) throw error
    return (data ?? []).map((row) => ({
      id: row.id,
      eventId: row.event_id,
      participantName: row.participant_name,
      slots: (row.slots ?? {}) as Record<string, SlotStatus>,
      updatedAt: row.updated_at,
    }))
  }

  const map = readLocalResponses()
  return map[eventId] ?? []
}

export async function saveParticipantResponse(
  eventId: string,
  participantName: string,
  slots: Record<string, SlotStatus>
): Promise<ParticipantResponse> {
  const trimmedName = participantName.trim()
  const now = new Date().toISOString()

  const sb = eventId === 'demo' ? null : getSupabase()
  if (sb) {
    const { data, error } = await sb
      .from('responses')
      .upsert(
        {
          event_id: eventId,
          participant_name: trimmedName,
          slots,
          updated_at: now,
        },
        { onConflict: 'event_id,participant_name' }
      )
      .select()
      .single()
    if (error) throw error
    return {
      id: data.id,
      eventId: data.event_id,
      participantName: data.participant_name,
      slots: (data.slots ?? {}) as Record<string, SlotStatus>,
      updatedAt: data.updated_at,
    }
  }

  const map = readLocalResponses()
  const list = map[eventId] ?? []
  const existingIdx = list.findIndex((r) => r.participantName === trimmedName)
  const record: ParticipantResponse = {
    id: existingIdx >= 0 ? list[existingIdx].id : `local-${Date.now()}`,
    eventId,
    participantName: trimmedName,
    slots: { ...slots },
    updatedAt: now,
  }
  if (existingIdx >= 0) {
    list[existingIdx] = record
  } else {
    list.push(record)
  }
  map[eventId] = list
  writeLocalResponses(map)
  return record
}

export async function updateConfirmedSlot(
  eventId: string,
  slot: ConfirmedSlot | null
): Promise<void> {
  const sb = eventId === 'demo' ? null : getSupabase()
  if (sb) {
    const { error } = await sb
      .from('events')
      .update({ confirmed_slot: slot })
      .eq('id', eventId)
    if (error) throw error
    return
  }

  const events = readLocalEvents()
  if (events[eventId]) {
    events[eventId] = { ...events[eventId], confirmedSlot: slot }
    writeLocalEvents(events)
  }
}

export function listRecentLocalEvents(): ScheduleEvent[] {
  const events = readLocalEvents()
  return Object.values(events).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  )
}
