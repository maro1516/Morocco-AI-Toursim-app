-- MSJ-108 follow-up: crypto as a payment option the traveller picks in My Bookings (owner ask, 2026-12-20).
--   * The host (host link) or an admin sets the price of an accepted request for online payment:
--     public.host_quote_booking. Guest requests carried no amount until now (pay on site, migration 053),
--     and the browser never chooses the amount (CLAUDE.md: no invented prices).
--   * The traveller sees that price with their request token (public.crypto_quotes_by_tokens) and presses
--     "Pay in crypto": the Edge Function crypto-pay reads the request and its price through
--     public.crypto_checkout_target (service role only) and opens a CoinGate order for exactly that price.
--   * At most one open payment per request (partial unique index), so a double press opens one order.
-- Still off everywhere: CRYPTO_PAYMENTS_ENABLED + config/features.ts `crypto_payments` (ADR-018, runbook).
-- Rollback: supabase/rollback/20261220000100_crypto_checkout.rollback.sql

alter table public.guest_booking_requests
  add column crypto_amount numeric(12, 2) check (crypto_amount is null or (crypto_amount > 0 and crypto_amount <= 100000)),
  add column crypto_currency text check (crypto_currency is null or crypto_currency in ('EUR', 'USD')),
  add column crypto_quoted_at timestamptz,
  add constraint guest_booking_requests_crypto_quote_pair check ((crypto_amount is null) = (crypto_currency is null));
comment on column public.guest_booking_requests.crypto_amount is
  'MSJ-108: price the host set for online (crypto) payment of an accepted request; null = pay on site only.';

create unique index payments_one_open_per_request on public.payments (booking_request_id)
  where status in ('created', 'new', 'pending', 'confirming');

-- A price can no longer change once a payment is open or done for the request.
create or replace function private.crypto_quote_locked(_request_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.payments p where p.booking_request_id = _request_id
                    and p.status in ('created', 'new', 'pending', 'confirming', 'paid', 'partially_refunded', 'refunded'));
$$;

-- Host (host link) or admin (ref): read, set or clear the online price of an accepted request.
-- With no _amount and _clear false it only reads. Returns the price and whether it is locked.
create or replace function public.host_quote_booking(
  _token text, _amount numeric default null, _currency text default null, _clear boolean default false, _ref text default null)
returns table (amount numeric, currency text, locked boolean)
language plpgsql volatile security definer set search_path = '' as $$
declare _g public.guest_booking_requests;
begin
  if _token is not null then
    select * into _g from public.guest_booking_requests where host_token_hash = private.guest_token_hash(_token) for update;
  elsif _ref is not null and (select private.is_admin()) then
    select * into _g from public.guest_booking_requests where ref = _ref for update;
  end if;
  if _g.id is null then raise exception 'invalid or expired link' using errcode = '42501'; end if;

  if _amount is not null or coalesce(_clear, false) then
    if _g.status not in ('approved', 'confirmed') then
      raise exception 'only an accepted request can carry a price' using errcode = '55000';
    end if;
    if private.crypto_quote_locked(_g.id) then
      raise exception 'a payment is open or done for this request' using errcode = '55000';
    end if;
    if coalesce(_clear, false) then
      update public.guest_booking_requests set crypto_amount = null, crypto_currency = null, crypto_quoted_at = null where id = _g.id;
    else
      if _amount <= 0 or _amount > 100000 or _amount <> round(_amount, 2) then
        raise exception 'amount must be above 0, at most 100000, with 2 decimals at most' using errcode = '22023';
      end if;
      if _currency is null or _currency not in ('EUR', 'USD') then
        raise exception 'currency must be EUR or USD' using errcode = '22023';
      end if;
      update public.guest_booking_requests set crypto_amount = _amount, crypto_currency = _currency, crypto_quoted_at = now()
       where id = _g.id;
    end if;
  end if;

  return query select g.crypto_amount, g.crypto_currency, private.crypto_quote_locked(g.id)
                 from public.guest_booking_requests g where g.id = _g.id;
end $$;

-- Traveller: the online price of their accepted requests (token holders only, like booking_requests_by_tokens).
create or replace function public.crypto_quotes_by_tokens(_tokens text[])
returns table (ref text, amount numeric, currency text)
language sql stable security definer set search_path = '' as $$
  select g.ref, g.crypto_amount, g.crypto_currency
    from public.guest_booking_requests g
   where g.token_hash in (select private.guest_token_hash(t) from unnest(coalesce(_tokens, '{}')) as t limit 50)
     and g.status in ('approved', 'confirmed') and g.crypto_amount is not null;
$$;

-- Edge Function (service role): what a traveller token may pay now.
create or replace function public.crypto_checkout_target(_token text)
returns table (request_id uuid, ref text, status text, amount numeric, currency text,
               open_payment_id uuid, open_payment_url text, open_payment_age_s int, paid boolean)
language sql stable security definer set search_path = '' as $$
  select g.id, g.ref, g.status, g.crypto_amount, g.crypto_currency,
         o.id, o.payment_url, extract(epoch from now() - o.created_at)::int,
         exists (select 1 from public.payments p where p.booking_request_id = g.id
                    and p.status in ('paid', 'partially_refunded', 'refunded'))
    from public.guest_booking_requests g
    left join lateral (select p.id, p.payment_url, p.created_at from public.payments p
                        where p.booking_request_id = g.id and p.status in ('created', 'new', 'pending', 'confirming')
                        limit 1) o on true
   where _token ~ '^[0-9a-f]{64}$' and g.token_hash = private.guest_token_hash(_token);
$$;

revoke all on function public.host_quote_booking(text, numeric, text, boolean, text) from public;
grant execute on function public.host_quote_booking(text, numeric, text, boolean, text) to anon, authenticated;
revoke all on function public.crypto_quotes_by_tokens(text[]) from public;
grant execute on function public.crypto_quotes_by_tokens(text[]) to anon, authenticated;
revoke all on function public.crypto_checkout_target(text) from public, anon, authenticated;
grant execute on function public.crypto_checkout_target(text) to service_role;
comment on function public.host_quote_booking(text, numeric, text, boolean, text) is
  'Callable by anon on purpose (MSJ-108): needs the host token (or an admin with _ref); sets the online price of an accepted request.';
comment on function public.crypto_quotes_by_tokens(text[]) is
  'Callable by anon on purpose (MSJ-108): returns only the online prices of requests whose 64-hex token the caller holds.';
comment on function public.crypto_checkout_target(text) is
  'Service role only (MSJ-108): read by the crypto-pay Edge Function before it opens a traveller checkout.';
