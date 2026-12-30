/*
  Database changes, oldest first. Never edit one that has already run: add a new one at the end.
  All money is in paise (₹1 = 100).
*/
export const MIGRATIONS = [
  `
create table products (
  id text primary key, slug text not null unique, name text not null, name_hi text not null default '',
  category text not null, description text not null default '',
  mrp int not null check (mrp > 0), price int not null check (price > 0 and price <= mrp),
  made_by text not null default '', importer text not null default '', origin text not null default '', best_before text not null default '',
  hsn text not null default '', gst_rate float8, photos text[] not null default '{}', model text,
  live boolean not null default true, sample boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table variants (
  id serial primary key, product_id text not null references products(id) on delete cascade,
  size text not null default '', stock int not null default 0 check (stock >= 0), pos int not null default 0, unique (product_id, size));
create table price_log (id serial primary key, product_id text not null references products(id) on delete cascade, price int not null, at timestamptz not null default now());
create index price_log_product on price_log (product_id, at);
create table stock_moves (
  id serial primary key, product_id text not null, size text not null default '', change int not null, reason text not null, at timestamptz not null default now());
create index stock_moves_product on stock_moves (product_id, at);
create table photos (name text primary key, data bytea not null);
create table customers (
  id text primary key, name text not null, phone text not null unique, email text not null default '',
  password text not null, version int not null default 1, created_at timestamptz not null default now());
create table resets (hash text primary key, customer_id text not null references customers(id) on delete cascade, expires_at timestamptz not null);
create table addresses (
  id serial primary key, customer_id text not null references customers(id) on delete cascade, name text not null, phone text not null,
  line text not null, area text not null default '', city text not null, state text not null, pin text not null, used_at timestamptz not null default now());
create table bags (id text primary key, customer_id text unique references customers(id) on delete cascade, coupon text, updated_at timestamptz not null default now());
create table bag_items (
  bag_id text not null references bags(id) on delete cascade, product_id text not null references products(id) on delete cascade,
  size text not null default '', qty int not null check (qty between 1 and 10), added_at timestamptz not null default now(), primary key (bag_id, product_id, size));
create table coupons (
  code text primary key, kind text not null check (kind in ('percent', 'flat')), value int not null check (value > 0),
  min_total int not null default 0, max_off int, ends_at timestamptz, max_uses int, per_phone int, live boolean not null default true, created_at timestamptz not null default now());
create table counters (name text primary key, n int not null);
insert into counters (name, n) values ('order', 1000), ('invoice', 0), ('complaint', 1000);
create table orders (
  id serial primary key, no text not null unique, token text not null, customer_id text references customers(id) on delete set null,
  status text not null, pay_method text not null check (pay_method in ('cod', 'online')), pay_status text not null,
  name text not null, phone text not null, email text not null default '', address jsonb not null, lang text not null default 'en',
  subtotal int not null, discount int not null default 0, coupon text, delivery int not null default 0, cod_fee int not null default 0, total int not null,
  customer_note text not null default '', shop_note text not null default '', reason text not null default '',
  courier text not null default '', tracking_no text not null default '', tracking_url text not null default '',
  invoice_no text unique, invoice_at timestamptz, rz_order text unique, rz_payment text, refund_ref text not null default '',
  stock_held boolean not null default true, created_at timestamptz not null default now(), delivered_at timestamptz);
create index orders_status on orders (status, created_at);
create index orders_phone on orders (phone);
create index orders_customer on orders (customer_id);
create table order_items (
  id serial primary key, order_id int not null references orders(id) on delete cascade, product_id text, slug text not null default '',
  name text not null, name_hi text not null default '', size text not null default '', photo text, hsn text not null default '', gst_rate float8,
  mrp int not null, price int not null, qty int not null);
create index order_items_order on order_items (order_id);
create table order_events (id serial primary key, order_id int not null references orders(id) on delete cascade, status text not null, by text not null, note text not null default '', at timestamptz not null default now());
create index order_events_order on order_events (order_id, at);
create table enquiries (
  id text primary key, type text not null, no text unique, name text not null, phone text not null, email text not null default '', city text not null default '',
  message text not null default '', product text not null default '', order_no text not null default '', reply text not null default '',
  acknowledged_at timestamptz, done_at timestamptz, created_at timestamptz not null default now());
create table settings (key text primary key, value text not null);
create table tries (key text not null, at timestamptz not null default now());
create index tries_key on tries (key, at);
alter table products enable row level security;
alter table variants enable row level security;
alter table price_log enable row level security;
alter table stock_moves enable row level security;
alter table photos enable row level security;
alter table customers enable row level security;
alter table resets enable row level security;
alter table addresses enable row level security;
alter table bags enable row level security;
alter table bag_items enable row level security;
alter table coupons enable row level security;
alter table counters enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_events enable row level security;
alter table enquiries enable row level security;
alter table settings enable row level security;
alter table tries enable row level security;
alter table migrations enable row level security;
`,
  `
alter table products add column net_quantity text not null default '';
alter table products add column ingredients text not null default '';
alter table products add column food text not null default '' check (food in ('', 'veg', 'nonveg'));
`,
  `
alter table customers drop column password;
alter table customers alter column phone drop not null;
alter table customers add column google_id text unique;
drop table resets;
create table otps (
  phone text primary key, hash text not null, tries int not null default 0, sent_at timestamptz not null default now(), expires_at timestamptz not null);
create table saved (
  customer_id text not null references customers(id) on delete cascade, product_id text not null references products(id) on delete cascade,
  at timestamptz not null default now(), primary key (customer_id, product_id));
alter table otps enable row level security;
alter table saved enable row level security;
`,
];
