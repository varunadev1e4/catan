-- Settle & Roll: secure rooms (safe to run again)
create table if not exists public.catan_games (
  code text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.catan_games enable row level security;
drop policy if exists "anyone can read games" on public.catan_games;
drop policy if exists "anyone can create games" on public.catan_games;
drop policy if exists "anyone can update games" on public.catan_games;
revoke all on table public.catan_games from anon, authenticated;
create extension if not exists pgcrypto with schema extensions;

create or replace function public.room_dev_id(p_secret text) returns text
language sql immutable set search_path = '' as $f$
  select left(encode(extensions.digest(p_secret, 'sha256'), 'hex'), 16)
$f$;

create or replace function public.room_get(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select state from public.catan_games where code = upper(p_code)
$f$;

create or replace function public.room_create(p_code text, p_state jsonb, p_secret text) returns boolean
language plpgsql security definer set search_path = '' as $f$
begin
  if length(p_secret) < 20 or length(p_code) < 6 or octet_length(p_state::text) > 300000 then return false; end if;
  insert into public.catan_games(code, state)
  values (upper(p_code), p_state || jsonb_build_object('host', public.room_dev_id(p_secret)));
  return true;
exception when unique_violation then return false;
end $f$;

create or replace function public.room_save(p_code text, p_state jsonb, p_secret text) returns boolean
language plpgsql security definer set search_path = '' as $f$
declare cur jsonb; me text := public.room_dev_id(p_secret); new_state jsonb;
begin
  if octet_length(p_state::text) > 300000 then return false; end if;
  select state into cur from public.catan_games where code = upper(p_code) for update;
  if cur is null then return false; end if;
  if coalesce((p_state->'G'->>'ver')::bigint, 0) <= coalesce((cur->'G'->>'ver')::bigint, 0) then return false; end if;
  if (cur->>'host') = me then
    new_state := p_state;
    if coalesce(new_state->>'host', '') <> me
       and not coalesce((new_state->'seats') ? (new_state->>'host'), false) then
      new_state := new_state || jsonb_build_object('host', me);
    end if;
  elsif coalesce((cur->'seats') ? me, false) then
    new_state := p_state || jsonb_build_object('host', cur->'host', 'seats', cur->'seats', 'S', cur->'S');
  else
    return false;
  end if;
  update public.catan_games set state = new_state, updated_at = now() where code = upper(p_code);
  return true;
end $f$;

revoke all on function public.room_dev_id(text) from public, anon, authenticated;
grant execute on function public.room_get(text) to anon, authenticated;
grant execute on function public.room_create(text, jsonb, text) to anon, authenticated;
grant execute on function public.room_save(text, jsonb, text) to anon, authenticated;
notify pgrst, 'reload schema';
