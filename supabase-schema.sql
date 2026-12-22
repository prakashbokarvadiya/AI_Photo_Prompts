-- ============================================================================
-- PromptVault: Supabase Database Schema & Row Level Security (RLS) Policies
-- Run this in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  prompt text not null,
  image_url text not null,
  imagekit_file_id text,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Grant table permissions to Supabase roles (required before RLS checks)
grant usage on schema public to anon, authenticated;
grant select on table public.photos to anon;
grant select, insert, update, delete on table public.photos to authenticated;

-- Enable Row Level Security
alter table public.photos enable row level security;

-- Drop existing policies if re-running
drop policy if exists "Public can read published photos" on public.photos;
drop policy if exists "Admin can read all photos" on public.photos;
drop policy if exists "Admin can insert photos" on public.photos;
drop policy if exists "Admin can update photos" on public.photos;
drop policy if exists "Admin can delete photos" on public.photos;

-- 1. Public visitors can ONLY read published photos
create policy "Public can read published photos"
  on public.photos
  for select
  to anon, authenticated
  using (published = true);

-- 2. Only the authorized admin can read ALL photos (including unpublished drafts)
create policy "Admin can read all photos"
  on public.photos
  for select
  to authenticated
  using (auth.jwt() ->> 'email' = 'him_1319@promptvault.local');

-- 3. Only the authorized admin can insert photos
create policy "Admin can insert photos"
  on public.photos
  for insert
  to authenticated
  with check (auth.jwt() ->> 'email' = 'him_1319@promptvault.local');

-- 4. Only the authorized admin can update photos
create policy "Admin can update photos"
  on public.photos
  for update
  to authenticated
  using (auth.jwt() ->> 'email' = 'him_1319@promptvault.local')
  with check (auth.jwt() ->> 'email' = 'him_1319@promptvault.local');

-- 5. Only the authorized admin can delete photos
create policy "Admin can delete photos"
  on public.photos
  for delete
  to authenticated
  using (auth.jwt() ->> 'email' = 'him_1319@promptvault.local');

-- Enable Realtime so published photos appear automatically on index.html
alter publication supabase_realtime add table public.photos;
