-- M5: khata voice reminders + reporting.
-- Apply after 0006_m4_media_and_substitutions.sql.

-- 1. Track when a customer last received a khata reminder so the shopkeeper
--    khata summary can show it.
alter table public.customers
  add column if not exists last_khata_reminder_at timestamptz;

-- 2. Recent-first khata history lookups per customer.
create index if not exists khata_entries_customer_created_at_idx
  on public.khata_entries (customer_id, created_at desc);
