-- Dragon Market: tables, types, constraints and indexes.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- Helpers and private data live here. This schema is never exposed by the API.
create schema if not exists private;
revoke all on schema private from public;

create type public.product_condition as enum ('new', 'used');
create type public.product_status as enum ('active', 'paused', 'sold');
create type public.fulfilment_method as enum ('pickup', 'delivery');
create type public.order_status as enum (
  'pending', 'accepted', 'rejected', 'awaiting_payment', 'paid', 'preparing',
  'ready_for_pickup', 'out_for_delivery', 'completed', 'cancelled');
create type public.report_target as enum ('product', 'user', 'review', 'message');
create type public.report_status as enum ('open', 'resolved', 'dismissed');
create type public.admin_role as enum ('super_admin', 'moderator', 'catalog', 'support');

-- One row per auth user. The email stays in auth.users and is never copied here.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  username text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  avatar_path text,
  city text not null default '' check (char_length(city) <= 80),
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Every user gets a store automatically: there is no seller application.
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  image_path text,
  city text not null default '' check (char_length(city) <= 80),
  is_open boolean not null default true,
  rating_avg numeric(3, 2) not null default 0,
  rating_count integer not null default 0,
  completed_orders integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null unique check (char_length(name) between 2 and 60),
  icon text not null default 'package',
  is_food boolean not null default false,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  category_id text not null references public.categories (id),
  name text not null check (char_length(name) between 2 and 120),
  description text not null check (char_length(description) between 1 and 4000),
  price bigint not null check (price between 1 and 10000000000),
  condition public.product_condition not null default 'new',
  stock integer not null default 0 check (stock between 0 and 100000),
  min_order integer not null default 1 check (min_order between 1 and 1000),
  status public.product_status not null default 'active',
  is_food boolean not null default false,
  allows_pickup boolean not null default true,
  allows_delivery boolean not null default false,
  fulfilment_note text not null default '' check (char_length(fulfilment_note) <= 400),
  location text not null check (char_length(location) between 2 and 120),
  is_featured boolean not null default false,
  sold_count integer not null default 0,
  removed_at timestamptz,
  removed_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (allows_pickup or allows_delivery)
);
create index products_store_idx on public.products (store_id);
create index products_category_idx on public.products (category_id, created_at desc);
create index products_recent_idx on public.products (created_at desc) where status = 'active' and removed_at is null;
create index products_price_idx on public.products (price);
create index products_name_trgm on public.products using gin (name extensions.gin_trgm_ops);
create index products_description_trgm on public.products using gin (description extensions.gin_trgm_ops);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null check (char_length(path) <= 300),
  position smallint not null check (position between 0 and 5), -- up to 6 photos
  unique (product_id, position)
);

-- Food-only fields, kept out of products so nothing is duplicated.
create table public.food_details (
  product_id uuid primary key references public.products (id) on delete cascade,
  ingredients text not null default '' check (char_length(ingredients) <= 2000),
  allergens text not null check (char_length(allergens) between 1 and 500),
  dietary text[] not null default '{}',
  storage_instructions text not null default '' check (char_length(storage_instructions) <= 500),
  made_on date,
  best_before date,
  preparation_time text not null default '' check (char_length(preparation_time) <= 60),
  portion_size text not null default '' check (char_length(portion_size) <= 60),
  servings integer check (servings between 1 and 1000),
  made_to_order boolean not null default false,
  preorder_date date,
  order_cutoff time,
  available_days smallint[] not null default '{0,1,2,3,4,5,6}',
  pirt_number text not null default '' check (char_length(pirt_number) <= 60),
  bpom_number text not null default '' check (char_length(bpom_number) <= 60),
  halal_number text not null default '' check (char_length(halal_number) <= 60),
  check (dietary <@ array['vegetarian','vegan','halal','gluten_free','dairy_free','nut_free','low_sugar']::text[]),
  check (available_days <@ '{0,1,2,3,4,5,6}'::smallint[] and cardinality(available_days) > 0),
  check (made_on is null or best_before is null or best_before >= made_on)
);
create index food_details_dietary_idx on public.food_details using gin (dietary);

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index favorites_product_idx on public.favorites (product_id);

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.cart_items (
  cart_id uuid not null references public.carts (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  quantity integer not null check (quantity between 1 and 100000),
  added_at timestamptz not null default now(),
  primary key (cart_id, product_id)
);
create index cart_items_product_idx on public.cart_items (product_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity (start with 1001) unique,
  checkout_id uuid not null,
  buyer_id uuid not null references public.profiles (id),
  store_id uuid not null references public.stores (id),
  status public.order_status not null default 'pending',
  method public.fulfilment_method not null,
  preferred_time text not null default '' check (char_length(preferred_time) <= 120),
  buyer_note text not null default '' check (char_length(buyer_note) <= 600),
  total bigint not null check (total > 0),
  payment_instructions text not null default '' check (char_length(payment_instructions) <= 600),
  payment_reference text not null default '' check (char_length(payment_reference) <= 120),
  close_reason text not null default '' check (char_length(close_reason) <= 300),
  buyer_paid_at timestamptz,        -- the buyer SAYS they paid
  seller_paid_at timestamptz,       -- the seller SAYS they received it
  buyer_completed_at timestamptz,
  seller_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (buyer_id, checkout_id, store_id) -- stops duplicate submissions
);
create index orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index orders_store_idx on public.orders (store_id, created_at desc);

-- Name and price are copied so past orders never change when a listing does.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null,
  unit_price bigint not null check (unit_price > 0),
  quantity integer not null check (quantity > 0),
  image_path text
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, id);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  pair_key text not null unique, -- one conversation per pair of people
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table public.conversation_participants (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_participants_user_idx on public.conversation_participants (user_id);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  product_id uuid references public.products (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- product_id null = the review of the seller; otherwise a review of that product.
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  store_id uuid not null references public.stores (id) on delete cascade,
  product_id uuid references public.products (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 2000),
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  unique nulls not distinct (order_id, product_id)
);
create index reviews_store_idx on public.reviews (store_id, created_at desc);
create index reviews_product_idx on public.reviews (product_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type public.report_target not null,
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 1000),
  is_food_safety boolean not null default false,
  status public.report_status not null default 'open',
  resolution_note text not null default '',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- Rows here are created only from the SQL editor (see private.grant_admin).
create table public.admin_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.admin_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table public.platform_settings (
  id boolean primary key default true check (id), -- a single row
  announcement text not null default '' check (char_length(announcement) <= 300),
  orders_paused boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.platform_settings default values;

create table private.gmail_identities (
  user_id uuid primary key references auth.users (id) on delete cascade,
  normalized_email text not null unique
);
create table private.rate_events (
  user_id uuid not null,
  action text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index rate_events_idx on private.rate_events (user_id, action, created_at);
