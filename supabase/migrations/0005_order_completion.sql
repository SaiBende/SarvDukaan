-- Order completion, payment recording, udhaar approval/khata and language/PII fixes.
-- Apply after 0001, 0002, 0003 and 0004.

-- 1. Delivery + payment state on orders.
--    payment_mode remains the customer's chosen preference; payment_status
--    records what actually happened when the order is delivered.
alter table public.orders
  add column if not exists delivered_at timestamptz,
  add column if not exists payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'udhaar')),
  add column if not exists payment_recorded_at timestamptz,
  add column if not exists udhaar_status text
    check (udhaar_status is null or udhaar_status in ('pending', 'approved', 'rejected'));

-- Udhaar is only allowed on udhaar orders. Existing udhaar orders start pending
-- approval so the shopkeeper explicitly approves credit before delivery.
update public.orders
set udhaar_status = 'pending'
where payment_mode = 'udhaar' and udhaar_status is null;

alter table public.orders
  drop constraint if exists orders_udhaar_status_payment_check;
alter table public.orders
  add constraint orders_udhaar_status_payment_check
  check (udhaar_status is null or payment_mode = 'udhaar');

-- 2. One udhaar charge per order, making delivery retries idempotent.
create unique index if not exists khata_entries_order_udhaar_unique
  on public.khata_entries (order_id)
  where type = 'udhaar' and order_id is not null;

-- One khata repayment record per order, making payment retries idempotent.
create unique index if not exists khata_entries_order_payment_unique
  on public.khata_entries (order_id)
  where type = 'payment' and order_id is not null;

-- 3. Distinguish Devanagari Hindi (hi-IN) from Roman Hinglish (hi-Latn-IN).
alter table public.customers alter column language set default 'hi-Latn-IN';
alter table public.shops alter column language set default 'hi-Latn-IN';

-- 4. PII minimisation for already-stored webhook payloads: rebuild every row
--    with only safe metadata, removing message bodies, profile names, phone
--    numbers (From/To/WaId), media URLs and any other extra fields.
update public.webhook_events
set payload = jsonb_strip_nulls(
  jsonb_build_object(
    'MessageSid', payload -> 'MessageSid',
    'MessageType', payload -> 'MessageType',
    'NumMedia', payload -> 'NumMedia'
  )
);
