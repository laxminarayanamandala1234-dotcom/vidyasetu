create table if not exists public.content_updates (
  id uuid primary key default gen_random_uuid(),
  source_type text not null check (source_type in ('rss', 'youtube', 'telegram', 'manual')),
  external_id text not null unique,
  title text not null,
  summary text not null default '',
  url text,
  exam_tag text,
  board text,
  subject text,
  approved boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists content_updates_approved_published_idx
  on public.content_updates (approved, published_at desc, created_at desc);

alter table public.content_updates enable row level security;

drop policy if exists "Anyone can read approved content updates"
  on public.content_updates;

create policy "Anyone can read approved content updates"
  on public.content_updates
  for select
  to anon, authenticated
  using (approved = true);

grant select on public.content_updates to anon, authenticated;
grant all privileges on public.content_updates to service_role;
