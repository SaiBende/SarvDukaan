-- Reliability additions:
-- 1. Per-phone conversation lock so burst/parallel WhatsApp messages for the
--    same sender are processed one after another instead of racing.
-- 2. Index for per-phone rate limiting / recent webhook lookup.

create table if not exists public.conversation_locks (
  phone text primary key,
  locked_until timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.conversation_locks enable row level security;

-- Atomically take the lock if it is free or its lease has expired.
create or replace function public.acquire_conversation_lock(
  p_phone text,
  p_ttl_seconds integer default 90
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_acquired boolean;
begin
  insert into public.conversation_locks (phone, locked_until, updated_at)
  values (
    p_phone,
    now() + make_interval(secs => greatest(5, least(p_ttl_seconds, 300))),
    now()
  )
  on conflict (phone) do update
    set locked_until = excluded.locked_until,
        updated_at = now()
    where public.conversation_locks.locked_until < now()
  returning true into v_acquired;

  return coalesce(v_acquired, false);
end;
$$;

create or replace function public.release_conversation_lock(p_phone text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.conversation_locks where phone = p_phone;
$$;

revoke all on function public.acquire_conversation_lock(text, integer) from public;
revoke all on function public.release_conversation_lock(text) from public;
grant execute on function public.acquire_conversation_lock(text, integer) to service_role;
grant execute on function public.release_conversation_lock(text) to service_role;

create index if not exists webhook_events_from_phone_created_at_idx
  on public.webhook_events (from_phone, created_at desc);
