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
  `
create index orders_created on orders (created_at);
create index orders_coupon on orders (coupon) where coupon is not null;
create index order_items_product on order_items (product_id);
create index addresses_customer on addresses (customer_id, used_at);
create index tries_at on tries (at);
delete from bags where customer_id is null;
`,
  `
create sequence member_no start 1001;
alter table customers add column code text unique;
update customers set code = 'MM' || nextval('member_no') where code is null;
alter table customers alter column code set default ('MM' || nextval('member_no'));
alter table customers alter column code set not null;
alter table customers add column sponsor_id text references customers(id);
alter table customers add column sponsor_at timestamptz;
alter table customers add column payout jsonb not null default '{}';
create index customers_sponsor on customers (sponsor_id);
alter table bags add column use_wallet boolean not null default false;
alter table orders add column member_off int not null default 0;
alter table orders add column wallet_used int not null default 0;
alter table orders add column commission_base int not null default 0;
create table wallet_entries (
  id bigserial primary key,
  customer_id text not null references customers(id),
  wallet text not null check (wallet in ('cash', 'spend')),
  amount int not null,
  kind text not null check (kind in ('commission', 'reversal', 'spend', 'refund', 'withdraw', 'withdraw_back', 'move', 'adjust')),
  state text not null default 'done' check (state in ('pending', 'done', 'void')),
  order_id int references orders(id),
  from_customer text references customers(id),
  level int,
  note text not null default '',
  at timestamptz not null default now());
create index wallet_owner on wallet_entries (customer_id, wallet, state);
create index wallet_order on wallet_entries (order_id) where order_id is not null;
create table withdrawals (
  id serial primary key,
  customer_id text not null references customers(id),
  amount int not null check (amount > 0),
  payout jsonb not null,
  status text not null default 'requested' check (status in ('requested', 'paid', 'rejected')),
  ref text not null default '',
  note text not null default '',
  created_at timestamptz not null default now(),
  done_at timestamptz);
create index withdrawals_open on withdrawals (status, created_at);
alter table wallet_entries enable row level security;
alter table withdrawals enable row level security;
`,
  /* The wallet book becomes append-only: nothing is ever changed or deleted, every move is a new line.
     Pending commission sits in its own 'pending' wallet and is moved out with new lines on delivery. */
  `
alter table wallet_entries drop constraint wallet_entries_wallet_check;
alter table wallet_entries add constraint wallet_entries_wallet_check check (wallet in ('cash', 'spend', 'pending'));
alter table wallet_entries drop constraint wallet_entries_kind_check;
alter table wallet_entries add constraint wallet_entries_kind_check check (kind in ('commission', 'release', 'void', 'reversal', 'spend', 'refund', 'withdraw', 'withdraw_back', 'move', 'adjust'));
alter table wallet_entries add column goes_to text check (goes_to in ('cash', 'spend'));
insert into wallet_entries (customer_id, wallet, amount, kind, order_id, from_customer, level, note, goes_to, at)
  select customer_id, 'pending', -amount, 'void', order_id, from_customer, level, 'Order cancelled', wallet, at from wallet_entries where state = 'void';
update wallet_entries set goes_to = wallet, wallet = 'pending', state = 'done' where state in ('pending', 'void');
alter table orders add column commission_state text not null default 'none' check (commission_state in ('none', 'pending', 'paid', 'cancelled', 'taken_back'));
update orders o set commission_state = case
  when exists (select 1 from wallet_entries e where e.order_id = o.id and e.kind = 'reversal') then 'taken_back'
  when exists (select 1 from wallet_entries e where e.order_id = o.id and e.kind = 'void') then 'cancelled'
  when exists (select 1 from wallet_entries e where e.order_id = o.id and e.kind = 'commission' and e.wallet = 'pending') then 'pending'
  when exists (select 1 from wallet_entries e where e.order_id = o.id and e.kind = 'commission') then 'paid'
  else 'none' end;
drop index wallet_owner;
create index wallet_owner on wallet_entries (customer_id, id) include (wallet, amount, kind);
create table wallet_totals (
  customer_id text primary key references customers(id),
  cash bigint not null default 0, spend bigint not null default 0, pending bigint not null default 0, earned bigint not null default 0,
  upto bigint not null default 0);
create table team_stats (customer_id text primary key references customers(id), total bigint not null default 0);
create table team_levels (customer_id text not null references customers(id), level smallint not null, n int not null default 0, primary key (customer_id, level));
create index customers_sponsor_at on customers (sponsor_id, sponsor_at);
create table cache (key text primary key, value jsonb not null, at timestamptz not null default now());
alter table wallet_totals enable row level security;
alter table team_stats enable row level security;
alter table team_levels enable row level security;
alter table cache enable row level security;
with recursive anc as (
  select id as member, sponsor_id as up, 1 as lvl from customers where sponsor_id is not null
  union all
  select anc.member, c.sponsor_id, anc.lvl + 1 from anc join customers c on c.id = anc.up where c.sponsor_id is not null and anc.lvl < 100000),
counted as (select up, count(*) as n from anc group by up),
levels as (insert into team_levels (customer_id, level, n) select up, lvl, count(*) from anc where lvl <= 10 group by up, lvl returning 1)
insert into team_stats (customer_id, total) select up, n from counted;
`,
  `
create sequence order_no;
select setval('order_no', (select n from counters where name = 'order'));
update customers set code = 'MN' || substr(code, 3) where code like 'MM%';
alter table customers alter column code set default ('MN' || nextval('member_no'));
`,
];
