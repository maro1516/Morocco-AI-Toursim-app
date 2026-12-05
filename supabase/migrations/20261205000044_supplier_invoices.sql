-- MSJ-223 (Perk benchmark): supplier invoices with approval routing, and duplicate detection for invoices and claims.
-- * The PDF goes to the private bucket `invoices`, under the company's folder: <company_id>/<file>.pdf.
-- * Routing follows the claim rules (MSJ-218): the submitter's manager when under the company limit in MAD,
--   manager then finance above it (or in another currency), finance alone when no manager is set.
--   Nobody decides their own invoice. Decisions are audited and the submitter is told.
-- * Duplicates are a warning, never a silent block: same supplier + amount + date, same invoice number, or same file.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoices', 'invoices', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create table if not exists public.supplier_invoices (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid references public.companies(id) on delete cascade,
  submitted_by   uuid default auth.uid() references auth.users(id) on delete set null,
  supplier       text not null check (char_length(btrim(supplier)) between 1 and 200),
  invoice_number text check (invoice_number is null or char_length(btrim(invoice_number)) between 1 and 60),
  amount         numeric(12,2) not null check (amount > 0),
  currency       char(3) not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  tax_amount     numeric(12,2) not null default 0 check (tax_amount >= 0),
  invoice_date   date not null,
  due_date       date,
  file_path      text check (file_path is null or file_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$'),
  file_hash      text check (file_hash is null or file_hash ~ '^[0-9a-f]{64}$'),
  booking_id     uuid references public.bookings(id) on delete set null,
  status         public.expense_status not null default 'pending',
  approval_path  text not null default 'finance' check (approval_path in ('manager', 'finance', 'manager_finance')),
  approval_step  text check (approval_step in ('manager', 'finance')),
  approver_id    uuid references auth.users(id) on delete set null,
  decided_at     timestamptz,
  created_at     timestamptz not null default now(),
  check (tax_amount <= amount),
  check (due_date is null or due_date >= invoice_date)
);
create index if not exists supplier_invoices_company_idx on public.supplier_invoices(company_id, status);
create index if not exists supplier_invoices_hash_idx on public.supplier_invoices(company_id, file_hash) where file_hash is not null;

-- ---------- RLS ----------
create or replace function private.can_see_invoice(i public.supplier_invoices)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    i.submitted_by = (select auth.uid()) or i.approver_id = (select auth.uid())
    or private.is_admin() or private.is_company_role(i.company_id, 'finance_manager'));
$$;

alter table public.supplier_invoices enable row level security;
create policy invoices_select on public.supplier_invoices for select to authenticated
  using (private.can_see_invoice(supplier_invoices));
create policy invoices_insert on public.supplier_invoices for insert to authenticated
  with check ((select private.current_company_id()) is not null);
create policy invoices_delete on public.supplier_invoices for delete to authenticated
  using (submitted_by = (select auth.uid()) and status = 'pending');
-- No update policy: decisions go through decide_invoice().

create or replace function private.invoices_route()
returns trigger language plpgsql security definer set search_path = '' as $$
declare mgr uuid; lim numeric;
begin
  if (select auth.uid()) is not null then
    new.submitted_by := (select auth.uid());
    new.company_id := private.current_company_id();
  end if;
  if new.company_id is null then raise exception 'Join a company to submit supplier invoices'; end if;
  if new.file_path is not null and split_part(new.file_path, '/', 1) <> new.company_id::text then
    raise exception 'The invoice file must be in your company''s folder';
  end if;
  if new.booking_id is not null and not exists (select 1 from public.bookings b where b.id = new.booking_id and b.company_id = new.company_id) then
    raise exception 'Link the invoice to one of your company''s booking requests';
  end if;
  new.status := 'pending'; new.decided_at := null;
  select manager_id into mgr from public.profiles where id = new.submitted_by;
  select manager_limit into lim from public.company_approval_rules where company_id = new.company_id;
  lim := coalesce(lim, 500);
  if mgr is null then
    new.approval_path := 'finance'; new.approval_step := 'finance'; new.approver_id := null;
  elsif new.currency = 'MAD' and new.amount < lim then
    new.approval_path := 'manager'; new.approval_step := 'manager'; new.approver_id := mgr;
  else
    new.approval_path := 'manager_finance'; new.approval_step := 'manager'; new.approver_id := mgr;
  end if;
  return new;
end $$;
drop trigger if exists invoices_route on public.supplier_invoices;
create trigger invoices_route before insert on public.supplier_invoices
  for each row execute function private.invoices_route();

create or replace function public.decide_invoice(_id uuid, _approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); i public.supplier_invoices;
begin
  select * into i from public.supplier_invoices where id = _id for update;
  if not found or i.status <> 'pending' or i.submitted_by = me
     or not ((i.approval_step = 'manager' and i.approver_id = me)
             or (i.approval_step = 'finance' and private.is_company_role(i.company_id, 'finance_manager'))) then
    raise exception 'You cannot decide this invoice';
  end if;
  if not _approve then
    update public.supplier_invoices set status = 'rejected', approval_step = null, approver_id = null, decided_at = now() where id = _id;
  elsif i.approval_step = 'manager' and i.approval_path = 'manager_finance' then
    update public.supplier_invoices set approval_step = 'finance', approver_id = null where id = _id;
  else
    update public.supplier_invoices set status = 'approved', approval_step = null, approver_id = null, decided_at = now() where id = _id;
  end if;
  select * into i from public.supplier_invoices where id = _id;
  insert into public.audit_logs (action, details, status, company_id)
    values ('invoice.decide', format('%s %s %s %s → %s', i.supplier, i.amount, i.currency, coalesce(i.invoice_number, ''), i.status || coalesce('/' || i.approval_step, '')), 'success', i.company_id);
  if i.status <> 'pending' and i.submitted_by is not null then
    insert into public.notifications (user_id, title, message, type) values (i.submitted_by,
      case when i.status = 'approved' then 'Supplier invoice approved' else 'Supplier invoice rejected' end,
      format('%s, %s %s', i.supplier, i.amount, i.currency), case when i.status = 'approved' then 'success' else 'warning' end);
  end if;
  return i.status::text || coalesce('/' || i.approval_step, '');
end $$;
revoke all on function public.decide_invoice(uuid, boolean) from public, anon;
grant execute on function public.decide_invoice(uuid, boolean) to authenticated;

-- ---------- Storage: company folder; finance and the uploader read ----------
create policy invoices_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'invoices' and (storage.foldername(name))[1] = (select private.current_company_id())::text);
create policy invoices_obj_select on storage.objects for select to authenticated
  using (bucket_id = 'invoices' and (storage.foldername(name))[1] = (select private.current_company_id())::text
         and (owner = (select auth.uid()) or (select private.is_admin())
              or private.is_company_role(private.current_company_id(), 'finance_manager')
              or exists (select 1 from public.supplier_invoices i where i.file_path = name and i.approver_id = (select auth.uid()))));
create policy invoices_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'invoices' and owner = (select auth.uid()));

-- ---------- Duplicate detection (warnings) ----------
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
revoke all on function public.find_duplicate_invoices(text, numeric, date, text, text) from public, anon;
grant execute on function public.find_duplicate_invoices(text, numeric, date, text, text) to authenticated;

/** The caller's own claims that look like the one being entered (same amount and date, similar merchant). */
create or replace function public.find_duplicate_expenses(_merchant text, _amount numeric, _date date)
returns table (id uuid, merchant text, amount numeric, currency text, expense_date date, status text)
language sql stable security invoker set search_path = '' as $$
  select e.id, e.merchant, e.amount, e.currency::text, e.expense_date, e.status::text
    from public.expenses e
   where e.user_id = (select auth.uid()) and e.amount = _amount and e.expense_date = _date
     and private.merchant_similar(e.merchant, _merchant)
   order by e.created_at desc limit 5;
$$;
revoke all on function public.find_duplicate_expenses(text, numeric, date) from public, anon;
grant execute on function public.find_duplicate_expenses(text, numeric, date) to authenticated;
grant execute on function private.merchant_similar(text, text) to authenticated;
grant execute on function private.norm_merchant(text) to authenticated;
