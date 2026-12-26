-- Derby's Collection Supabase Schema
-- Run in Supabase SQL Editor when switching from local JSON storage to production Postgres.

create table if not exists public.derbys_products (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.derbys_orders (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.derbys_wholesale_inquiries (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.derbys_settings (
  id text primary key default 'singleton',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (API routes use SUPABASE_SERVICE_ROLE_KEY server-side)
alter table public.derbys_products enable row level security;
alter table public.derbys_orders enable row level security;
alter table public.derbys_wholesale_inquiries enable row level security;
alter table public.derbys_settings enable row level security;
