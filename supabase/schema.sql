-- ============================================================
-- Energia CRM System — Supabase / PostgreSQL Schema (v1.0)
-- Run this entire script inside Supabase Dashboard > SQL Editor
-- ============================================================

-- Extensions
create extension if not exists "pgcrypto";

-- ---------- 1. PROFILES (multi-user ready) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  role text not null default 'admin' check (role in ('admin', 'manager', 'sales')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Automatically create profile row on signup (first user = admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  user_count int;
begin
  select count(*) into user_count from public.profiles;
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    case when user_count = 0 then 'admin' else 'sales' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------- 2. FISCAL YEARS ----------
create table if not exists public.fiscal_years (
  year int primary key,
  is_active boolean not null default false,
  report_month int not null default 1 check (report_month between 1 and 12),
  due_soon_days int not null default 7 check (due_soon_days between 1 and 60),
  created_at timestamptz not null default now()
);

insert into public.fiscal_years (year, is_active, report_month, due_soon_days)
values (2027, true, 1, 7)
on conflict (year) do nothing;

-- ---------- 3. MONTHLY TARGETS (individually editable Jan-Dec) ----------
create table if not exists public.monthly_targets (
  id uuid primary key default gen_random_uuid(),
  year int not null references public.fiscal_years(year) on delete cascade,
  month int not null check (month between 1 and 12),
  salesperson_name text not null default 'Hashim',
  salesperson_id uuid references public.profiles(id) on delete set null,
  target_amount numeric(14,2) not null default 1000000,
  updated_at timestamptz not null default now(),
  unique (year, month, salesperson_name)
);

-- Seed 2027 monthly targets (1,000,000 SAR/month, all editable in Settings)
insert into public.monthly_targets (year, month, salesperson_name, target_amount)
select 2027, m, 'Hashim', 1000000
from generate_series(1, 12) as m
on conflict (year, month, salesperson_name) do nothing;

-- ---------- 4. MONTHLY ACHIEVED OVERRIDES ----------
create table if not exists public.monthly_achieved_overrides (
  id uuid primary key default gen_random_uuid(),
  year int not null references public.fiscal_years(year) on delete cascade,
  month int not null check (month between 1 and 12),
  salesperson_name text not null default 'Hashim',
  override_amount numeric(14,2) not null,
  reason text,
  updated_at timestamptz not null default now(),
  unique (year, month, salesperson_name)
);

-- ---------- 5. QUOTE CATEGORIES ----------
create table if not exists public.quote_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0,
  is_active boolean not null default true
);

insert into public.quote_categories (name, sort_order) values
  ('Consumables', 1),
  ('Welding Machines', 2),
  ('Budgetary', 3)
on conflict (name) do nothing;

-- ---------- 6. CUSTOMERS (starts empty!) ----------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address_location text default '',
  payment_terms text not null default '30 days' check (payment_terms in ('Cash', '30 days', '60 days', '90 days')),
  is_important boolean not null default false,
  date_started date,
  potential_value numeric(14,2) not null default 0,
  notes text default '',
  drive_url text default '',
  owner_name text not null default 'Hashim',
  owner_id uuid references public.profiles(id) on delete set null,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_name on public.customers(name);
create index if not exists idx_customers_important on public.customers(is_important);

-- ---------- 7. CUSTOMER MAPPING: DEPARTMENTS & CONTACTS ----------
create table if not exists public.customer_contacts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  department text not null default '',
  contact_name text not null,
  designation text default '',
  phone text default '',
  whatsapp text default '',
  email text default '',
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- 8. CUSTOMER MAPPING: CONSUMABLES USED ----------
create table if not exists public.customer_consumables (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  item_name text not null,
  brand text default '',
  notes text default '',
  created_at timestamptz not null default now()
);

-- ---------- 9. CUSTOMER MAPPING: MACHINES USED ----------
create table if not exists public.customer_machines (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  machine_name text not null,
  brand text default '',
  notes text default '',
  created_at timestamptz not null default now()
);

-- ---------- 10. CUSTOMER MONTHLY TARGET & FORECAST ----------
create table if not exists public.customer_monthly_forecasts (
  id uuid primary key default gen_random_uuid(),
  year int not null references public.fiscal_years(year) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  month int not null check (month between 1 and 12),
  target_amount numeric(14,2) not null default 0,
  forecast_amount numeric(14,2) not null default 0,
  updated_at timestamptz not null default now(),
  unique (year, customer_id, month)
);

-- ---------- 11. MATERIAL DEMAND FORECAST (total split evenly across range) ----------
create table if not exists public.material_forecasts (
  id uuid primary key default gen_random_uuid(),
  year int not null references public.fiscal_years(year) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  material_name text not null,
  brand text default '',
  unit text not null default 'kg',
  quantity numeric(14,3) not null default 0,
  start_month int not null check (start_month between 1 and 12),
  end_month int not null check (end_month between 1 and 12),
  notes text default '',
  created_at timestamptz not null default now(),
  check (end_month >= start_month)
);

-- ---------- 12. VISIT PLANS ----------
create table if not exists public.visit_plans (
  id uuid primary key default gen_random_uuid(),
  year int not null default 2027,
  customer_id uuid not null references public.customers(id) on delete cascade,
  planned_date date not null,
  planned_time text default '',
  visit_type text not null default 'Sales' check (visit_type in ('Sales', 'Collection', 'Technical', 'Delivery')),
  purpose text default '',
  priority text not null default 'Normal' check (priority in ('Low', 'Normal', 'High')),
  status text not null default 'Planned' check (status in ('Planned', 'Completed', 'Rescheduled', 'Cancelled')),
  owner_name text not null default 'Hashim',
  owner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- 13. DAILY VISIT REPORTS ----------
create table if not exists public.daily_visit_reports (
  id uuid primary key default gen_random_uuid(),
  year int not null default 2027,
  customer_id uuid not null references public.customers(id) on delete cascade,
  visit_plan_id uuid references public.visit_plans(id) on delete set null,
  visit_date date not null,
  contact_met text default '',
  visit_type text not null default 'Sales' check (visit_type in ('Sales', 'Collection', 'Technical', 'Delivery')),
  gps_lat double precision,
  gps_lng double precision,
  gps_label text default '',
  discussion text default '',
  outcome text default '',
  competitor_notes text default '',
  next_visit_date date,
  action_needed text default '',
  action_date date,
  manager_signed_off boolean not null default false,
  signed_off_by text default '',
  signed_off_at timestamptz,
  manager_comment text default '',
  owner_name text not null default 'Hashim',
  owner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- 14. QUOTES PIPELINE ----------
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  year int not null references public.fiscal_years(year) on delete cascade,
  quote_no text default '',
  category text not null default 'Consumables',
  customer_id uuid not null references public.customers(id) on delete cascade,
  product_summary text not null default '',
  value numeric(14,2) not null default 0,
  probability numeric(5,2) not null default 50 check (probability between 0 and 100),
  status text not null default 'Active' check (status in ('Active', 'Under Negotiation', 'Follow-up', 'Won', 'Lost', 'On Hold')),
  follow_up_date date,
  notes text default '',
  drive_url text default '',
  owner_name text not null default 'Hashim',
  owner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 15. PENDING ORDERS ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  year int not null references public.fiscal_years(year) on delete cascade,
  quote_id uuid references public.quotes(id) on delete set null,
  customer_id uuid not null references public.customers(id) on delete cascade,
  item_summary text not null default '',
  amount numeric(14,2) not null default 0,
  supplier text default '',
  pr_po_no text default '',
  expected_delivery_date date,
  delivered boolean not null default false,
  delivered_date date,
  notes text default '',
  owner_name text not null default 'Hashim',
  owner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- 16. INVOICES (Invoice Date drives Achieved Sales) ----------
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  year int not null references public.fiscal_years(year) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  customer_id uuid not null references public.customers(id) on delete cascade,
  invoice_no text not null default '',
  invoice_date date not null,
  amount numeric(14,2) not null default 0,
  due_date date not null,
  follow_up_date date,
  follow_up_notes text default '',
  owner_name text not null default 'Hashim',
  owner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_invoices_date on public.invoices(invoice_date);
create index if not exists idx_invoices_due_date on public.invoices(due_date);

-- ---------- 17. PAYMENTS (multiple partial payments per invoice) ----------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  payment_date date not null,
  amount numeric(14,2) not null check (amount > 0),
  method text default 'Bank Transfer',
  reference text default '',
  notes text default '',
  created_at timestamptz not null default now()
);

-- ---------- 18. LOST ORDERS ----------
create table if not exists public.lost_orders (
  id uuid primary key default gen_random_uuid(),
  year int not null references public.fiscal_years(year) on delete cascade,
  quote_id uuid references public.quotes(id) on delete set null,
  customer_id uuid not null references public.customers(id) on delete cascade,
  product_summary text not null default '',
  amount numeric(14,2) not null default 0,
  lost_reason text default '',
  lost_date date not null default current_date,
  owner_name text not null default 'Hashim',
  owner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- 19. ATTACHMENTS ----------
create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  file_name text not null,
  storage_path text default '',
  external_url text default '',
  uploaded_at timestamptz not null default now()
);

-- ---------- ROW LEVEL SECURITY (authenticated users now, ready for team roles) ----------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'fiscal_years', 'monthly_targets', 'monthly_achieved_overrides',
    'quote_categories', 'customers', 'customer_contacts', 'customer_consumables',
    'customer_machines', 'customer_monthly_forecasts', 'material_forecasts',
    'visit_plans', 'daily_visit_reports', 'quotes', 'orders', 'invoices',
    'payments', 'lost_orders', 'attachments'
  ] loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists "Authenticated access" on public.%I;', t);
    execute format(
      'create policy "Authenticated access" on public.%I for all to authenticated using (true) with check (true);',
      t
    );
  end loop;
end $$;

-- ---------- STORAGE BUCKET (optional small PDFs/photos) ----------
insert into storage.buckets (id, name, public)
values ('crm-attachments', 'crm-attachments', false)
on conflict (id) do nothing;
