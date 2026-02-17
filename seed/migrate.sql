-- AI Product Index — Supabase Schema
-- Run this in the Supabase SQL Editor to create all tables

-- Products table (162 rows, seeded once)
create table if not exists products (
  id text primary key,
  name text not null,
  category text not null,
  color text default '#e5e5e5',
  icon text default '',
  description text default ''
);

-- Prompts table (23 rows, seeded once)
create table if not exists prompts (
  id text primary key,
  text text not null,
  category text not null
);

-- Benchmark runs (1 per week)
create table if not exists benchmark_runs (
  id text primary key default gen_random_uuid()::text,
  started_at timestamptz default now(),
  completed_at timestamptz,
  status text default 'running' check (status in ('running', 'completed', 'failed')),
  total_cost numeric(10,4) default 0,
  config jsonb default '{}'::jsonb
);

-- Model responses (192 per run = 48 tasks x 4 models)
create table if not exists responses (
  id bigint generated always as identity primary key,
  run_id text references benchmark_runs(id) on delete cascade,
  task_id text not null,
  model_id text not null,
  response_text text,
  latency_ms integer default 0,
  tokens_in integer default 0,
  tokens_out integer default 0,
  cost_usd numeric(10,6) default 0,
  success boolean default true,
  error text,
  created_at timestamptz default now()
);

create index if not exists idx_responses_run on responses(run_id);
create index if not exists idx_responses_task_model on responses(task_id, model_id);

-- Product mentions extracted from responses
create table if not exists product_mentions (
  id bigint generated always as identity primary key,
  response_id bigint references responses(id) on delete cascade,
  product_id text not null,
  mention_type text not null check (mention_type in ('first_pick', 'mentioned')),
  position integer default 0,
  confidence numeric(3,2) default 1.0,
  source text default 'dictionary'
);

create index if not exists idx_mentions_response on product_mentions(response_id);
create index if not exists idx_mentions_product on product_mentions(product_id);

-- Cached rankings JSON (1 per run, served by api/rankings.js)
create table if not exists cached_rankings (
  id bigint generated always as identity primary key,
  run_id text references benchmark_runs(id) on delete cascade,
  rankings jsonb not null,
  computed_at timestamptz default now()
);

create index if not exists idx_cached_rankings_computed on cached_rankings(computed_at desc);

-- Row Level Security (allow service role full access, anon read on cached_rankings)
alter table products enable row level security;
alter table prompts enable row level security;
alter table benchmark_runs enable row level security;
alter table responses enable row level security;
alter table product_mentions enable row level security;
alter table cached_rankings enable row level security;

-- Service role can do everything (used by API functions)
create policy "Service role full access" on products for all using (true) with check (true);
create policy "Service role full access" on prompts for all using (true) with check (true);
create policy "Service role full access" on benchmark_runs for all using (true) with check (true);
create policy "Service role full access" on responses for all using (true) with check (true);
create policy "Service role full access" on product_mentions for all using (true) with check (true);
create policy "Service role full access" on cached_rankings for all using (true) with check (true);
