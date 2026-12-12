-- Cloud save (1.37): one row per signed-in player (Supabase Auth, Google sign-in) holding that player's
-- save, in the same Supabase project as the Hall of Fame (tools/ranking.sql). The game reaches it only
-- through the four functions below, always as the signed-in player (auth.uid()); nobody can read or
-- change another player's row, and the public (anon) key can't touch it at all.
--
-- rev goes up by one with every save. A device sends the rev its game is built on (p_base); if the
-- cloud has moved on (another device saved), cloud_put changes nothing and returns -rev, and the game
-- asks the player which game to keep. p_base -1 overwrites on purpose (the player chose this device's
-- game).

create table if not exists public.cloud_saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  summary jsonb not null default '{}'::jsonb,
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.cloud_saves enable row level security;

drop policy if exists "cloud: read own" on public.cloud_saves;
drop policy if exists "cloud: add own" on public.cloud_saves;
drop policy if exists "cloud: change own" on public.cloud_saves;
drop policy if exists "cloud: remove own" on public.cloud_saves;
create policy "cloud: read own" on public.cloud_saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "cloud: add own" on public.cloud_saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cloud: change own" on public.cloud_saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "cloud: remove own" on public.cloud_saves for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.cloud_saves from anon;
grant select, insert, update, delete on public.cloud_saves to authenticated;

-- What the cloud holds, without the save itself: { rev, at, summary } or null
create or replace function public.cloud_head()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('rev', s.rev, 'at', s.updated_at, 'summary', s.summary)
  from public.cloud_saves s where s.user_id = (select auth.uid());
$$;

-- The whole save: { rev, at, data } or null
create or replace function public.cloud_get()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('rev', s.rev, 'at', s.updated_at, 'data', s.data)
  from public.cloud_saves s where s.user_id = (select auth.uid());
$$;

-- Save: returns the new rev, or -rev when the cloud has another game (nothing changed)
create or replace function public.cloud_put(p_data jsonb, p_summary jsonb, p_base integer)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cur integer;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'no save'; end if;
  if octet_length(p_data::text) > 4000000 then raise exception 'save too big'; end if;
  select s.rev into cur from public.cloud_saves s where s.user_id = uid for update;
  if cur is null then
    insert into public.cloud_saves (user_id, data, summary, rev) values (uid, p_data, coalesce(p_summary, '{}'::jsonb), 1);
    return 1;
  end if;
  if p_base >= 0 and p_base <> cur then return -cur; end if;
  update public.cloud_saves set data = p_data, summary = coalesce(p_summary, '{}'::jsonb), rev = cur + 1, updated_at = now()
  where user_id = uid;
  return cur + 1;
end $$;

-- Delete my cloud save and my sign-in (Google Play asks every app with accounts to offer this in the app)
create or replace function public.cloud_delete_me()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not signed in'; end if;
  delete from public.cloud_saves where user_id = uid;
  delete from auth.users where id = uid;
end $$;

revoke all on function public.cloud_head() from public, anon;
revoke all on function public.cloud_get() from public, anon;
revoke all on function public.cloud_put(jsonb, jsonb, integer) from public, anon;
revoke all on function public.cloud_delete_me() from public, anon;
grant execute on function public.cloud_head() to authenticated;
grant execute on function public.cloud_get() to authenticated;
grant execute on function public.cloud_put(jsonb, jsonb, integer) to authenticated;
grant execute on function public.cloud_delete_me() to authenticated;
