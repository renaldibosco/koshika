-- Koshika: saved items for signed-in users.
-- Policies use (select auth.uid()) so Postgres checks the user once per query, not once per row (Supabase performance advisor).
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
create policy "own rows: read"   on public.saved_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: insert" on public.saved_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: delete" on public.saved_items for delete to authenticated using ((select auth.uid()) = user_id);

-- Lets a signed-in user delete their own account (saved_items go with it via ON DELETE CASCADE).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Least privilege: visitors who are not signed in get nothing; signed-in users may only read, add and delete (RLS limits them to their own rows).
revoke all on table public.saved_items from anon;
revoke truncate, references, trigger, update on table public.saved_items from authenticated;
grant select, insert, delete on table public.saved_items to authenticated;
