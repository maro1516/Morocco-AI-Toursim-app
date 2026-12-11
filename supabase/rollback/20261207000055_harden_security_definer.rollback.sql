-- Rollback for 20261207000055_harden_security_definer.sql. Run in one transaction, then delete the
-- 20261207000055 row from supabase_migrations.schema_migrations. Restores the 044/053 function bodies
-- and the previous default privileges. The per-function anon revokes are left in place on purpose
-- (no screen calls those RPCs as anon); re-grant one only if a real anonymous caller needs it.
begin;
alter default privileges for role postgres grant execute on functions to public;
alter default privileges for role postgres in schema public grant execute on functions to anon;
alter default privileges for role postgres in schema private revoke execute on functions from anon, authenticated, service_role;
drop index if exists public.guest_booking_requests_created_at_idx;
create or replace function public.find_duplicate_invoices(_supplier text, _amount numeric, _invoice_date date,
                                                          _invoice_number text default null, _file_hash text default null)
returns table (id uuid, supplier text, amount numeric, currency text, invoice_date date, status text, reason text)
language sql stable security definer set search_path = '' as $$
  select i.id, i.supplier, i.amount, i.currency::text, i.invoice_date, i.status::text,
         case when _file_hash is not null and i.file_hash = _file_hash then 'same_file'
              when _invoice_number is not null and lower(btrim(i.invoice_number)) = lower(btrim(_invoice_number))
                   and private.merchant_similar(i.supplier, _supplier) then 'same_number'
              else 'same_amount_date' end
    from public.supplier_invoices i
   where i.company_id = private.current_company_id()
     and ((_file_hash is not null and i.file_hash = _file_hash)
          or (_invoice_number is not null and lower(btrim(i.invoice_number)) = lower(btrim(_invoice_number)) and private.merchant_similar(i.supplier, _supplier))
          or (i.amount = _amount and i.invoice_date = _invoice_date and private.merchant_similar(i.supplier, _supplier)))
   order by i.created_at desc
   limit 5;
$$;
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
  select count(*) into _recent from public.guest_booking_requests g
   where lower(g.email) = lower(trim(_email)) and g.created_at > now() - interval '1 hour';
  if _recent >= 5 then
    raise exception 'too many requests from this email, try again in an hour' using errcode = '53400';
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
commit;
