-- Scoutscope visit events (anonymous, no names or emails)
-- Run once: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.
-- The website can ONLY add rows. It cannot read, change or delete. You read the data in the dashboard.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  visitor uuid not null,
  event text not null check (event in ('view','dir_search','dir_filter','dir_copy','dir_email','dir_staff','order_start','order_submit','pay_click')),
  path text not null check (char_length(path) <= 100),
  source text check (char_length(source) <= 100),
  detail text check (char_length(detail) <= 100)
);

alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant insert on public.events to anon;
grant all on public.events to service_role;

drop policy if exists "website can record visits" on public.events;
create policy "website can record visits" on public.events for insert to anon with check (true);

create index if not exists events_created_idx on public.events (created_at);
