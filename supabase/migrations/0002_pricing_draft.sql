-- Saved partial shopkeeper pricing reply while a confirmed order is still
-- waiting for availability and a final total. Cleared once the order is priced.

alter table public.orders
  add column if not exists pricing_draft jsonb
    check (pricing_draft is null or jsonb_typeof(pricing_draft) = 'object');
