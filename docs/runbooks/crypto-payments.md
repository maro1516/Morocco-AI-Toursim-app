# Crypto payments (CoinGate) — how to switch them on

Built in MSJ-108 / ADR-018. **Off everywhere.** Nothing here takes a payment until the owner does every step below.

## 0. Legal first (blocking)
Checked 2026-12-11:
- The Office des Changes stated in November 2017 that operations in virtual currencies breach the exchange regulations.
  Bank Al-Maghrib and the AMMC warned the public at the same time. This is still the rule that applies.
- Draft law 42-25 on crypto-assets (published November 2025) is **not adopted**; the government aims for 2027.
  The draft treats crypto-assets as financial assets, **not as a means of payment**, and keeps the dirham as the only legal currency.
- So a company registered in Morocco should not accept crypto today, even when the provider converts it to EUR.
  Options to discuss with a lawyer: wait for law 42-25 and its implementing rules, or sell through a company registered
  where crypto acceptance is legal (for example in the EU, where CoinGate is licensed under MiCA), with the tax and
  exchange-control consequences that go with it.
Do not go further without written advice.

## 1. CoinGate account (owner)
1. Open a business account at coingate.com (KYB: company documents, beneficial owners). Start with the **sandbox**
   (separate sign-up, separate credentials).
2. Merchant » API » Apps: create an app, keep the **API auth token**. Callback format: JSON or form, both work.
3. Choose the settlement currency (EUR by default here) and the payout bank account.

## 2. Supabase (preprod first)
```bash
supabase secrets set --project-ref <preprod-ref> \
  COINGATE_API_TOKEN=<sandbox token> COINGATE_ENV=sandbox COINGATE_RECEIVE_CURRENCY=EUR \
  PUBLIC_SITE_URL=https://pp.moroccoaitour.com CRYPTO_PAYMENTS_ENABLED=true
supabase functions deploy crypto-pay --project-ref <preprod-ref>   # verify_jwt = false comes from supabase/config.toml
```
Migration `20261211000056_crypto_payments.sql` is applied by the normal preprod deploy (`supabase db push`).

## 3. Screens (preprod first)
In `config/features.ts`, change `crypto_payments` to `envs: ['development', 'preprod']`, open a PR into `preprod`.

## 4. Test on preprod
How it works for users (2026-12-20): the host accepts a request, then sets an **online price** (EUR or USD) on the
same host link page. The traveller then sees "Pay {amount} in crypto" in My Bookings next to "pay on site". The
server opens the CoinGate order for exactly that price (the browser only sends the request token).
1. Send a booking request, accept it as host (/partner/review?token=…).
2. On the same page, under "Online price (crypto)", enter an amount and EUR/USD → Save price.
3. Open My Bookings with the traveller link: press "Pay … in crypto", you land on CoinGate. Pay with a sandbox wallet.
   (Admin fallback: on /partner/review without a token, "Crypto payment link" creates a page for any accepted request.)
4. Check `public.payments` (status `paid`, `paid_at`) and `public.payment_events` (one row per status).
5. Re-send the callback from CoinGate (Dashboard → API → Callback testing): a second row must NOT appear (`duplicate`).

## 5. Production (only after 0 is cleared)
Same secrets on the production project with the **live** token and `COINGATE_ENV=live`, deploy the function, then add
`'production'` to `crypto_payments` envs in a PR. Optional hardening: allow only CoinGate's callback IPs
(https://api.coingate.com/v2/ips-v4) in front of the function.

## Switch off
`supabase secrets set CRYPTO_PAYMENTS_ENABLED=false` (new orders refused at once; callbacks for existing orders still
recorded), then remove the envs from `crypto_payments`. Rollback of the tables: `supabase/rollback/20261211000056_crypto_payments.rollback.sql`.

## Security notes
- No card or wallet data on our side: the traveller pays on CoinGate's hosted page.
- The API token is only in Supabase function secrets (never in `VITE_*`, the repo or Jira).
- Callbacks are not signed by CoinGate: the webhook checks a random per-payment token (only its SHA-256 is stored),
  then reads the order back with the API and checks order id, our payment id, amount and currency before recording.
- Status moves only forward and each provider order + status is recorded once (enforced in Postgres).
