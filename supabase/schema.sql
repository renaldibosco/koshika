-- Koshika: saved items for signed-in users.
-- Run this once in Supabase → SQL Editor → New query → Run.
create table if not exists public.saved_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  title text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists saved_items_user_idx on public.saved_items (user_id, created_at desc);

-- Row Level Security: every user can see and change only their own rows.
alter table public.saved_items enable row level security;
drop policy if exists "own rows: read" on public.saved_items;
drop policy if exists "own rows: insert" on public.saved_items;
drop policy if exists "own rows: delete" on public.saved_items;
create policy "own rows: read"   on public.saved_items for select using (auth.uid() = user_id);
create policy "own rows: insert" on public.saved_items for insert with check (auth.uid() = user_id);
create policy "own rows: delete" on public.saved_items for delete using (auth.uid() = user_id);
