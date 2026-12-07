-- MSJ-371 follow-up: harden the SECURITY DEFINER functions exposed through /rest/v1/rpc.
--
-- Audit 2026-12-07 (prod advisors 0028/0029): 33 SECURITY DEFINER functions in `public` are callable by
-- `authenticated`, 8 of them also by `anon`. Every one checks who is calling inside its body (is_admin,
-- auth.uid(), company role, or a 64-hex token hash), and the screens call them as RPCs, so revoking
-- EXECUTE from `authenticated` would break the app. What this migration fixes:
--   1. New functions in `public` are no longer executable by PUBLIC/anon by default (Supabase grants
--      that implicitly, which is how the admin-only 054 functions ended up callable by anon).
--      A function meant for guests must now say `grant execute ... to anon` explicitly.
--   2. anon loses EXECUTE on every SECURITY DEFINER function that needs a signed-in user
--      (admin_pending_booking_requests and issue_host_review_token were callable by anon).
--   3. find_duplicate_invoices no longer reveals supplier, amount or status of an invoice the caller
--      cannot read under RLS (a colleague's invoice): it still warns, with the caller's own values.
--   4. submit_booking_request (anonymous) refuses oversized payloads and caps the global rate,
--      so the per-email limit cannot be dodged by rotating addresses.
-- The functions that stay callable by anon or every signed-in user are documented with COMMENT ON.

-- 1. Default privileges for functions created later by postgres.
--    The PUBLIC grant is global (a per-schema statement cannot remove it), so revoke it globally, then:
--    public  -> authenticated + service_role only (Supabase's own default also named anon: removed);
--    private -> unchanged behaviour (not exposed by the API; RLS helpers must stay callable by every role).
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
alter default privileges for role postgres in schema public grant execute on functions to authenticated, service_role;
alter default privileges for role postgres in schema private grant execute on functions to anon, authenticated, service_role;

-- 2. Signed-in only: no EXECUTE for PUBLIC or anon.
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and p.proname in (
         'admin_companies', 'admin_create_company', 'admin_invite_to_company', 'admin_pending_booking_requests',
         'ai_cost_summary', 'analytics_funnel', 'check_blocked_property', 'claim_mileage', 'claim_per_diem',
         'company_travellers', 'decide_expense', 'decide_expenses', 'decide_invoice', 'experiment_results',
         'find_duplicate_invoices', 'iam_admins', 'issue_host_review_token', 'log_mcp_call', 'mfa_status',
         'my_permissions', 'platform_metrics', 'request_booking', 'set_approval_manager',
         'set_duty_of_care_opt_out', 'set_mfa_enforcement', 'set_policy_group', 'weekly_metrics')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- 3. Duplicate invoices: warn on any match in the company, but only show details the caller may read.
create or replace function public.find_duplicate_invoices(_supplier text, _amount numeric, _invoice_date date,
                                                          _invoice_number text default null, _file_hash text default null)
returns table (id uuid, supplier text, amount numeric, currency text, invoice_date date, status text, reason text)
language sql stable security definer set search_path = '' as $$
  select i.id,
         case when private.can_see_invoice(i) then i.supplier else btrim(_supplier) end,
         case when private.can_see_invoice(i) then i.amount else _amount end,
         i.currency::text,
         case when private.can_see_invoice(i) then i.invoice_date else _invoice_date end,
         case when private.can_see_invoice(i) then i.status::text end,   -- null = a colleague's invoice
         case when _file_hash is not null and i.file_hash = _file_hash then 'same_file'
              when _invoice_number is not null and lower(btrim(i.invoice_number)) = lower(btrim(_invoice_number))
                   and private.merchant_similar(i.supplier, _supplier) then 'same_number'
              else 'same_amount_date' end
    from public.supplier_invoices i
   where (select auth.uid()) is not null
     and i.company_id = private.current_company_id()
     and ((_file_hash is not null and i.file_hash = _file_hash)
          or (_invoice_number is not null and lower(btrim(i.invoice_number)) = lower(btrim(_invoice_number)) and private.merchant_similar(i.supplier, _supplier))
          or (i.amount = _amount and i.invoice_date = _invoice_date and private.merchant_similar(i.supplier, _supplier)))
   order by i.created_at desc
   limit 5;
$$;
revoke execute on function public.find_duplicate_invoices(text, numeric, date, text, text) from public, anon;
grant execute on function public.find_duplicate_invoices(text, numeric, date, text, text) to authenticated;

-- 4. Anonymous booking request: payload size and global rate caps (the table checks stay as they are).
create or replace function public.submit_booking_request(
  _kind text, _items jsonb, _start_date date, _end_date date, _guests int, _notes text,
  _full_name text, _email text, _phone text, _lang text default 'en')
returns table (ref text, token text)
language plpgsql security definer set search_path = '' as $$
declare
  _token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  _ref text;
  _recent int;
begin
  if _start_date is null or _start_date < (now() at time zone 'Africa/Casablanca')::date then
    raise exception 'start date must be today or later' using errcode = '22023';
  end if;
  if octet_length(coalesce(_items, '[]'::jsonb)::text) > 16000 then
    raise exception 'too many or too large items' using errcode = '22023';
  end if;
  -- Serialise the rate checks so parallel calls cannot slip past them.
  perform pg_advisory_xact_lock(hashtextextended('submit_booking_request', 411));
  select count(*) into _recent from public.guest_booking_requests g
   where lower(g.email) = lower(trim(_email)) and g.created_at > now() - interval '1 hour';
  if _recent >= 5 then
    raise exception 'too many requests from this email, try again in an hour' using errcode = '53400';
  end if;
  select count(*) into _recent from public.guest_booking_requests g where g.created_at > now() - interval '1 hour';
  if _recent >= 300 then
    raise exception 'we are receiving too many requests right now, try again later' using errcode = '53400';
  end if;
  loop
    _ref := 'MAT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.guest_booking_requests g where g.ref = _ref);
  end loop;
  insert into public.guest_booking_requests (ref, token_hash, kind, items, start_date, end_date, guests, notes, full_name, email, phone, lang)
  values (_ref, private.guest_token_hash(_token), _kind, coalesce(_items, '[]'::jsonb), _start_date, _end_date, _guests,
          nullif(trim(_notes), ''), trim(_full_name), lower(trim(_email)), trim(_phone), coalesce(nullif(_lang, ''), 'en'));
  return query select _ref, _token;
end $$;
revoke execute on function public.submit_booking_request(text, jsonb, date, date, int, text, text, text, text, text) from public;
grant execute on function public.submit_booking_request(text, jsonb, date, date, int, text, text, text, text, text) to anon, authenticated;

create index if not exists guest_booking_requests_created_at_idx on public.guest_booking_requests (created_at);

-- 5. Public by design (advisors 0028/0029 will keep listing them; the reason is recorded here).
comment on function public.submit_booking_request(text, jsonb, date, date, int, text, text, text, text, text) is
  'Public by design (MSJ-411): guests request a booking without an account. Rate-limited per email and globally; payload capped.';
comment on function public.booking_requests_by_tokens(text[]) is
  'Public by design (MSJ-411): returns only the requests whose 64-hex token the caller holds; no email or phone.';
comment on function public.host_booking_request(text, text) is
  'Public by design (MSJ-412): host reads one request with its private link token; the _ref path is admin-only.';
comment on function public.host_respond_booking(text, text, text, text, text, date, date, text) is
  'Public by design (MSJ-412): host answers with its private link token; the _ref path is admin-only.';
comment on function public.traveler_respond_booking(text, text) is
  'Public by design (MSJ-412): traveller confirms with its private link token.';
comment on function public.rate_booking(text, integer, text) is
  'Public by design (MSJ-412): traveller rates a confirmed past trip with its private link token, once.';
