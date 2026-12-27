-- Checkout details
-- Customers can save a default delivery address and payment preference so
-- repeat orders can be confirmed in one message. Each order keeps a snapshot
-- of where and how it should be delivered.

alter table public.customers
  add column if not exists address text,
  add column if not exists preferred_payment_mode text
    check (
      preferred_payment_mode is null
      or preferred_payment_mode in ('cash', 'upi', 'udhaar')
    );

alter table public.orders
  add column if not exists delivery_address text,
  add column if not exists delivery_time text;
