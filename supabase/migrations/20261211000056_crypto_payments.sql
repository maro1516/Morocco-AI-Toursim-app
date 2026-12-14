-- MSJ-108 (S3-01), first adapter: crypto payments through a hosted checkout (CoinGate), switched OFF.
-- Provider-agnostic tables, so a card provider (CMI or a merchant of record, ADR-005) can plug in later.
--   * An admin creates a payment for one booking request, with an amount the host has confirmed
--     (never an invented price, CLAUDE.md). The Edge Function `crypto-pay` creates the provider order and
--     stores its hosted payment page. No card or wallet data ever touches our servers.
--   * The provider calls the webhook when the order changes. The function checks the per-payment token
--     (only its SHA-256 is stored here), reads the order back from the provider API, then records the
--     event through public.record_payment_event: idempotent (one row per provider order + status) and
--     status moves only forward (new → pending → confirming → paid → refunded), enforced here.
--   * Travellers see the status and the payment page of their own requests with the request token
--     (public.payments_by_tokens), like booking_requests_by_tokens.
-- Nothing here takes a payment by itself: the function refuses to create orders unless the server env
-- CRYPTO_PAYMENTS_ENABLED=true, and the screens are off in every environment (config/features.ts).
-- Legal status (2026-12): crypto payments are not allowed for a Moroccan business yet (Office des Changes
-- 2017; law 42-25 still a draft). See docs/runbooks/crypto-payments.md before switching anything on.
-- Rollback: supabase/rollback/20261211000056_crypto_payments.rollback.sql

create table public.payments (
  id                 uuid primary key default gen_random_uuid(),
  booking_request_id uuid not null references public.guest_booking_requests (id) on delete restrict,
  provider           text not null check (provider in ('coingate', 'sandbox')),
  provider_order_id  text,
  status             text not null default 'created'
                     check (status in ('created', 'new', 'pending', 'confirming', 'paid', 'invalid', 'expired',
                                       'canceled', 'refunded', 'partially_refunded', 'failed')),
  amount             numeric(12, 2) not null check (amount > 0 and amount <= 100000),
  currency           text not null check (currency in ('EUR', 'USD')),
  payment_url        text check (payment_url is null or payment_url ~ '^https://'),
  callback_token_hash text not null unique check (callback_token_hash ~ '^[0-9a-f]{64}$'),
  pay_amount         numeric(30, 10),
  pay_currency       text check (char_length(pay_currency) <= 20),
  receive_amount     numeric(30, 10),
  receive_currency   text check (char_length(receive_currency) <= 20),
  created_by         uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  paid_at            timestamptz,
  unique (provider, provider_order_id)
);
create index payments_booking_request_idx on public.payments (booking_request_id, created_at desc);
create index payments_created_by_idx on public.payments (created_by);

create table public.payment_events (
  id          bigint generated always as identity primary key,
  payment_id  uuid not null references public.payments (id) on delete cascade,
  provider    text not null,
  event_key   text not null check (char_length(event_key) <= 200),
  status      text not null,
  payload     jsonb not null default '{}'::jsonb check (pg_column_size(payload) <= 16384),
  received_at timestamptz not null default now(),
  unique (provider, event_key)
);
create index payment_events_payment_idx on public.payment_events (payment_id, received_at desc);

alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
-- Admins read in the console; every write goes through the service role (Edge Function) and the RPC below.
create policy payments_admin_select on public.payments for select to authenticated using ((select private.is_admin()));
create policy payment_events_admin_select on public.payment_events for select to authenticated using ((select private.is_admin()));
revoke all on public.payments, public.payment_events from anon, authenticated;
grant select on public.payments, public.payment_events to authenticated;
grant all on public.payments, public.payment_events to service_role;

-- Status order: a late or replayed callback can never move a payment backwards (e.g. paid → pending).
create or replace function private.payment_status_rank(_status text)
returns int language sql immutable set search_path = '' as $$
  select case _status
    when 'created' then 0 when 'new' then 1 when 'pending' then 2 when 'confirming' then 3
    when 'expired' then 4 when 'canceled' then 4 when 'invalid' then 4 when 'failed' then 4
    when 'paid' then 5 when 'partially_refunded' then 6 when 'refunded' then 7
    else -1 end;
$$;

create or replace function private.touch_payment()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  -- What was asked for never changes after creation.
  new.booking_request_id := old.booking_request_id; new.provider := old.provider; new.amount := old.amount;
  new.currency := old.currency; new.callback_token_hash := old.callback_token_hash;
  new.created_by := old.created_by; new.created_at := old.created_at;
  new.provider_order_id := coalesce(old.provider_order_id, new.provider_order_id);
  if private.payment_status_rank(new.status) < private.payment_status_rank(old.status) then
    new.status := old.status;
  end if;
  if new.status = 'paid' and old.paid_at is null then new.paid_at := now(); end if;
  return new;
end $$;
create trigger payments_touch before update on public.payments
  for each row execute function private.touch_payment();

-- Called by the webhook (service role) after it has read the order back from the provider.
-- Returns 'recorded', 'duplicate' (same provider order + status already seen) or 'ignored' (older status).
create or replace function public.record_payment_event(
  _payment_id uuid, _provider text, _provider_order_id text, _status text, _payload jsonb,
  _pay_amount numeric default null, _pay_currency text default null,
  _receive_amount numeric default null, _receive_currency text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  _p public.payments;
  _key text := _provider_order_id || ':' || _status;
begin
  if private.payment_status_rank(_status) < 1 then
    raise exception 'unknown payment status %', _status using errcode = '22023';
  end if;
  select * into _p from public.payments where id = _payment_id for update;
  if not found then raise exception 'payment not found' using errcode = 'P0002'; end if;
  if _p.provider <> _provider then raise exception 'provider mismatch' using errcode = '22023'; end if;
  if _p.provider_order_id is not null and _p.provider_order_id <> _provider_order_id then
    raise exception 'order mismatch' using errcode = '22023';
  end if;
  insert into public.payment_events (payment_id, provider, event_key, status, payload)
  values (_payment_id, _provider, _key, _status, coalesce(_payload, '{}'::jsonb))
  on conflict (provider, event_key) do nothing;
  if not found then return 'duplicate'; end if;
  if private.payment_status_rank(_status) < private.payment_status_rank(_p.status) then return 'ignored'; end if;
  update public.payments
     set status = _status, provider_order_id = coalesce(provider_order_id, _provider_order_id),
         pay_amount = coalesce(_pay_amount, pay_amount), pay_currency = coalesce(_pay_currency, pay_currency),
         receive_amount = coalesce(_receive_amount, receive_amount), receive_currency = coalesce(_receive_currency, receive_currency)
   where id = _payment_id;
  return 'recorded';
end $$;

-- Payments of the requests behind the traveller's tokens. The payment page is only returned while the
-- order can still be paid; no provider ids, tokens or crypto amounts are exposed.
create or replace function public.payments_by_tokens(_tokens text[])
returns table (ref text, status text, amount numeric, currency text, payment_url text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select g.ref, p.status, p.amount, p.currency,
         case when p.status in ('created', 'new', 'pending') then p.payment_url end,
         p.updated_at
    from public.payments p
    join public.guest_booking_requests g on g.id = p.booking_request_id
   where g.token_hash in (select private.guest_token_hash(t) from unnest(coalesce(_tokens, '{}')) as t limit 50)
   order by p.created_at desc;
$$;

revoke all on function public.record_payment_event(uuid, text, text, text, jsonb, numeric, text, numeric, text) from public, anon, authenticated;
grant execute on function public.record_payment_event(uuid, text, text, text, jsonb, numeric, text, numeric, text) to service_role;
revoke all on function public.payments_by_tokens(text[]) from public;
grant execute on function public.payments_by_tokens(text[]) to anon, authenticated;
comment on function public.payments_by_tokens(text[]) is
  'Callable by anon on purpose (MSJ-108): returns only the payments of requests whose 64-hex token the caller holds.';
comment on function public.record_payment_event(uuid, text, text, text, jsonb, numeric, text, numeric, text) is
  'Service role only (MSJ-108): called by the crypto-pay webhook after reading the order back from the provider.';
