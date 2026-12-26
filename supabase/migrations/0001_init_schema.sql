-- SarvDukaan initial schema
-- Run in the Supabase SQL editor or through the Supabase CLI.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  language text not null default 'hi-IN',
  delivery_charge numeric(10, 2) not null default 0 check (delivery_charge >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  phone text not null,
  name text,
  language text not null default 'hi-IN',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, phone)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  customer_id uuid not null references public.customers (id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft', 'confirmed', 'priced', 'accepted', 'delivered', 'cancelled', 'expired')),
  delivery_charge numeric(10, 2) not null default 0 check (delivery_charge >= 0),
  total numeric(10, 2) check (total is null or total >= 0),
  payment_mode text check (payment_mode is null or payment_mode in ('cash', 'upi', 'udhaar')),
  pending_questions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(pending_questions) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  name text not null,
  quantity numeric(10, 2) check (quantity is null or quantity > 0),
  unit text,
  unit_price numeric(10, 2) check (unit_price is null or unit_price >= 0),
  available boolean,
  note text,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create table public.khata_entries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  amount numeric(10, 2) not null check (amount > 0),
  type text not null check (type in ('udhaar', 'payment')),
  note text,
  created_at timestamptz not null default now()
);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  message_sid text not null unique,
  from_phone text not null,
  payload jsonb not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index orders_shop_id_idx on public.orders (shop_id);
create index orders_customer_id_idx on public.orders (customer_id);
create index orders_status_idx on public.orders (status);
create index order_items_order_id_idx on public.order_items (order_id, position);
create index khata_entries_customer_id_idx on public.khata_entries (customer_id);
create index khata_entries_order_id_idx on public.khata_entries (order_id);
create index webhook_events_created_at_idx on public.webhook_events (created_at desc);

-- ---------------------------------------------------------------------------
-- Updated-at triggers
-- ---------------------------------------------------------------------------

create trigger shops_set_updated_at
before update on public.shops
for each row execute function public.set_updated_at();

create trigger customers_set_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Enabled with no open policies: the server-side secret key bypasses RLS,
-- while browser clients get no access until owner-scoped policies are added
-- (e.g. when the shopkeeper dashboard is built).
-- ---------------------------------------------------------------------------

alter table public.shops enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.khata_entries enable row level security;
alter table public.webhook_events enable row level security;
