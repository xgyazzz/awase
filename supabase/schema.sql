-- ScheduleSync データベーススキーマ (Supabase / PostgreSQL)
-- Supabase の SQL Editor にそのまま貼り付けて実行してください。

create table if not exists public.events (
  id text primary key,
  title text not null,
  description text not null default '',
  dates text[] not null,
  start_hour integer not null default 9,
  end_hour integer not null default 22,
  confirmed_slot jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.responses (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.events(id) on delete cascade,
  participant_name text not null,
  slots jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (event_id, participant_name)
);

-- インデックス
create index if not exists idx_responses_event_id on public.responses(event_id);

-- RLS（ログイン不要の日程調整アプリのため、URLを知っている人が読み書きできる設定）
alter table public.events enable row level security;
alter table public.responses enable row level security;

create policy "Anyone can read events"
  on public.events for select using (true);

create policy "Anyone can create events"
  on public.events for insert with check (true);

create policy "Anyone can update events"
  on public.events for update using (true);

create policy "Anyone can read responses"
  on public.responses for select using (true);

create policy "Anyone can insert responses"
  on public.responses for insert with check (true);

create policy "Anyone can update responses"
  on public.responses for update using (true);

create policy "Anyone can delete responses"
  on public.responses for delete using (true);
