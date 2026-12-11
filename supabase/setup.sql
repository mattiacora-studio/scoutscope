-- Scoutscope database setup
-- Run once: Supabase dashboard > SQL Editor > New query > paste all of this > Run.
-- Safe to run again. It will not delete any orders.
--
-- What this builds
--   public.submissions       one row per order (details from the form)
--   public.submission_files  one row per uploaded file (cover photo, footage)
--   storage bucket "footage" private bucket for uploaded files
-- Who can do what
--   The website (anonymous role) can ONLY create new orders and record files for an order it just created.
--   It cannot read, change or delete anything. You see everything in the dashboard.

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------

create table if not exists public.submissions (
  id uuid primary key,
  created_at timestamptz not null default now(),

  -- Yours to manage in the Table Editor
  status text not null default 'new'
    check (status in ('new', 'paid', 'editing', 'delivered', 'refunded', 'cancelled')),
  paid boolean not null default false,
  paid_at timestamptz,
  internal_notes text,

  -- Player
  player_first text not null check (char_length(player_first) between 1 and 60),
  player_last text not null check (char_length(player_last) between 1 and 60),
  position text not null check (char_length(position) between 1 and 200),  -- one or more, comma separated
  grad_year int check (grad_year between 2020 and 2040),
  club text not null check (char_length(club) between 1 and 100),
  jersey text not null check (char_length(jersey) between 1 and 4),
  kit_color text check (char_length(kit_color) between 1 and 60),  -- no longer asked on the form

  -- Recruiting details (optional)
  gpa numeric(3, 2) check (gpa between 0 and 5),
  height text check (char_length(height) <= 20),
  foot text check (foot in ('Right', 'Left', 'Both')),
  player_instagram text check (player_instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  achievements text check (char_length(achievements) <= 1000),

  -- Footage
  veo_link text check (char_length(veo_link) <= 500 and veo_link ~* '^https://'),
  game_details text check (char_length(game_details) <= 6000),  -- also lists uploaded files

  -- Parent or guardian
  parent_name text not null check (char_length(parent_name) between 1 and 100),
  parent_email text not null
    check (char_length(parent_email) between 3 and 160 and parent_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  parent_phone text check (char_length(parent_phone) <= 30),

  -- Permission
  consent_guardian boolean not null check (consent_guardian = true),
  consent_feature boolean not null default false,
  consent_at timestamptz not null default now(),

  -- Which link they came from
  utm_source text check (char_length(utm_source) <= 100),
  utm_medium text check (char_length(utm_medium) <= 100),
  utm_content text check (char_length(utm_content) <= 100)
);

create index if not exists submissions_created_at_idx on public.submissions (created_at desc);
create index if not exists submissions_parent_email_idx on public.submissions (lower(parent_email));

create table if not exists public.submission_files (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  kind text not null check (kind in ('footage', 'cover')),
  path text not null check (char_length(path) between 40 and 300),
  original_name text check (char_length(original_name) <= 200),
  size_bytes bigint check (size_bytes >= 0),
  content_type text check (char_length(content_type) <= 100)
);

create index if not exists submission_files_submission_idx on public.submission_files (submission_id);

-- ---------------------------------------------------------------------------
-- Helper: is this order new enough to accept uploads?
-- Lives in a private schema so it is not exposed through the public API.
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon;

create or replace function private.submission_open(sid text)
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  if sid is null or sid !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return exists (
    select 1
    from public.submissions s
    where s.id = sid::uuid
      and s.created_at > now() - interval '24 hours'
  );
end;
$$;

revoke all on function private.submission_open(text) from public;
grant execute on function private.submission_open(text) to anon;

-- ---------------------------------------------------------------------------
-- Row level security: the website can insert, nothing else
-- ---------------------------------------------------------------------------

alter table public.submissions enable row level security;
alter table public.submission_files enable row level security;

revoke all on public.submissions from anon, authenticated;
revoke all on public.submission_files from anon, authenticated;
grant insert on public.submissions to anon;
grant insert on public.submission_files to anon;
grant all on public.submissions to service_role;
grant all on public.submission_files to service_role;

drop policy if exists "website can create orders" on public.submissions;
create policy "website can create orders"
  on public.submissions
  for insert
  to anon
  with check (
    status = 'new'
    and paid = false
    and paid_at is null
    and internal_notes is null
    and consent_guardian = true
  );

drop policy if exists "website can record files for a new order" on public.submission_files;
create policy "website can record files for a new order"
  on public.submission_files
  for insert
  to anon
  with check (
    private.submission_open(submission_id::text)
    and path like submission_id::text || '/%'
  );

-- ---------------------------------------------------------------------------
-- Private file storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'footage',
  'footage',
  false,
  26214400, -- 25 MB per file: cover photos only. Footage arrives as a link (free plan caps files at 50 MB).
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "website can upload to a new order folder" on storage.objects;
create policy "website can upload to a new order folder"
  on storage.objects
  for insert
  to anon
  with check (
    bucket_id = 'footage'
    and private.submission_open((storage.foldername(name))[1])
  );

-- No select, update or delete policies exist for anon, so uploaded files cannot be listed, read or removed from the website.
