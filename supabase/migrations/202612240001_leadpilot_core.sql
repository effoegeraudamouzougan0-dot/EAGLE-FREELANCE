create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null default '',
  company_name text not null default '',
  email text,
  phone text,
  website text,
  timezone text not null default 'Africa/Porto-Novo',
  currency text not null default 'XOF',
  locale text not null default 'fr-BJ',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  place_id text not null,
  name text not null,
  category text,
  address text,
  city text,
  phone text,
  website_uri text,
  rating numeric(3,1),
  user_rating_count integer not null default 0,
  opportunity_score integer not null default 0 check (opportunity_score between 0 and 100),
  estimated_budget integer not null default 0 check (estimated_budget >= 0),
  status text not null default 'detected'
    check (status in ('detected','contacted','contract_sent','validated','deposit_paid','in_production','delivered','settled','ignored')),
  source text not null default 'google_places'
    check (source in ('google_places','openstreetmap','manual')),
  score_explanation jsonb not null default '{}'::jsonb,
  detected_at timestamptz not null default now(),
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(place_id)
);

create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  channel text not null default 'whatsapp'
    check (channel in ('whatsapp','email')),
  subject text,
  message text not null,
  price_fcfa integer not null default 0 check (price_fcfa >= 0),
  estimated_days integer not null default 0 check (estimated_days >= 0),
  deposit_fcfa integer not null default 0 check (deposit_fcfa >= 0),
  status text not null default 'draft'
    check (status in ('draft','ready','sent','accepted','declined')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  proposal_id uuid references public.proposals(id) on delete set null,
  public_token text not null unique,
  client_name text not null,
  client_phone text,
  client_email text,
  title text not null,
  description text not null default '',
  terms jsonb not null default '{}'::jsonb,
  total_fcfa integer not null check (total_fcfa >= 0),
  deposit_fcfa integer not null check (deposit_fcfa >= 0),
  status text not null default 'draft'
    check (status in ('draft','sent','validated','revoked','expired')),
  expires_at timestamptz,
  validated_at timestamptz,
  validation_ip inet,
  pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(public_token)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  contract_id uuid not null references public.contracts(id) on delete cascade,
  provider text not null default 'fedapay' check (provider in ('fedapay')),
  provider_transaction_id text not null unique,
  amount_xof integer not null check (amount_xof >= 0),
  currency text not null default 'XOF',
  status text not null default 'pending'
    check (status in ('pending','paid','failed','cancelled','refunded')),
  paid_at timestamptz,
  provider_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider_transaction_id)
);

create table if not exists public.deliverables (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  contract_id uuid not null references public.contracts(id) on delete cascade,
  delivery_token text not null unique,
  title text not null,
  description text,
  file_path text,
  kind text not null default 'other'
    check (kind in ('logo','poster','website','text','other')),
  status text not null default 'draft'
    check (status in ('draft','ready','delivered','revoked')),
  expires_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(delivery_token)
);

create table if not exists public.detection_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('google_places','openstreetmap','manual','cron')),
  status text not null default 'running'
    check (status in ('running','completed','failed','quota_exceeded')),
  leads_found integer not null default 0 check (leads_found >= 0),
  leads_created integer not null default 0 check (leads_created >= 0),
  error_message text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists profiles_owner_id_idx on public.profiles(owner_id);
create index if not exists leads_owner_id_idx on public.leads(owner_id);
create index if not exists leads_status_idx on public.leads(status);
create index if not exists leads_score_idx on public.leads(opportunity_score desc);
create index if not exists leads_place_id_idx on public.leads(place_id);
create unique index if not exists leads_place_id_global_idx on public.leads(place_id);
create index if not exists proposals_owner_id_idx on public.proposals(owner_id);
create index if not exists proposals_status_idx on public.proposals(status);
create index if not exists contracts_owner_id_idx on public.contracts(owner_id);
create index if not exists contracts_status_idx on public.contracts(status);
create index if not exists contracts_public_token_idx on public.contracts(public_token);
create index if not exists payments_owner_id_idx on public.payments(owner_id);
create index if not exists payments_status_idx on public.payments(status);
create unique index if not exists payments_provider_transaction_id_idx on public.payments(provider_transaction_id);
create index if not exists deliverables_owner_id_idx on public.deliverables(owner_id);
create index if not exists deliverables_status_idx on public.deliverables(status);
create index if not exists deliverables_delivery_token_idx on public.deliverables(delivery_token);
create index if not exists detection_runs_owner_id_idx on public.detection_runs(owner_id);
create index if not exists audit_logs_owner_id_idx on public.audit_logs(owner_id);
create index if not exists audit_logs_created_at_idx on public.audit_logs(created_at desc);

alter table public.profiles enable row level security;
alter table public.leads enable row level security;
alter table public.proposals enable row level security;
alter table public.contracts enable row level security;
alter table public.payments enable row level security;
alter table public.deliverables enable row level security;
alter table public.detection_runs enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_owner_all" on public.profiles
  for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "leads_owner_all" on public.leads
  for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "proposals_owner_all" on public.proposals
  for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "contracts_owner_all" on public.contracts
  for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "payments_owner_all" on public.payments
  for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "deliverables_owner_all" on public.deliverables
  for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "detection_runs_owner_all" on public.detection_runs
  for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "audit_logs_owner_all" on public.audit_logs
  for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

insert into storage.buckets (id, name, public)
values ('leadpilot-private', 'leadpilot-private', false)
on conflict (id) do update set public = false;

create policy "leadpilot_private_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'leadpilot-private' and (owner_id::text = auth.uid()::text));
create policy "leadpilot_private_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'leadpilot-private' and (owner_id::text = auth.uid()::text));
create policy "leadpilot_private_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'leadpilot-private' and (owner_id::text = auth.uid()::text))
  with check (bucket_id = 'leadpilot-private' and (owner_id::text = auth.uid()::text));
create policy "leadpilot_private_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'leadpilot-private' and (owner_id::text = auth.uid()::text));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, owner_id, email, full_name)
  values (
    new.id,
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
