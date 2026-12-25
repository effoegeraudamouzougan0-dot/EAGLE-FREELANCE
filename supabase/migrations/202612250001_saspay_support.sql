alter table public.payments
  drop constraint if exists payments_provider_check;

alter table public.payments
  add constraint payments_provider_check
  check (provider in ('fedapay', 'saspay'));

alter table public.payments
  add column if not exists charged_xof integer
    check (charged_xof is null or charged_xof >= 0),
  add column if not exists net_amount_xof integer
    check (net_amount_xof is null or net_amount_xof >= 0);

create index if not exists payments_contract_provider_created_idx
  on public.payments(contract_id, provider, created_at desc);

create unique index if not exists payments_one_pending_saspay_per_contract_idx
  on public.payments(contract_id)
  where provider = 'saspay' and status = 'pending';
