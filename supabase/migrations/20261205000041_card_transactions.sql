-- MSJ-220 (Perk benchmark): card transactions, automatic receipt matching, and "block the card until receipts are in".
-- * card_transactions are entered by finance (or imported from CSV) until a card issuer is connected. Last 4 digits only:
--   the table has no column for a card number, and the cards table already keeps only last_four.
-- * Each transaction is matched to the cardholder's expense with the same amount and currency, a date within ±2 days,
--   and a similar merchant name. The match runs in the database when either side arrives.
-- * Company setting "block after N days without receipt": a card with an overdue transaction (no matched expense, or
--   a matched expense without receipt) is frozen by the database and cannot be unfrozen by the cardholder; it
--   unfreezes by itself when the last missing receipt arrives. A daily job re-checks the dates.

alter table public.virtual_cards
  add column if not exists receipt_blocked boolean not null default false;

create table if not exists public.company_card_rules (
  company_id       uuid primary key references public.companies(id) on delete cascade,
  block_after_days integer check (block_after_days between 1 and 90),  -- null = never block
  updated_at       timestamptz not null default now()
);
create trigger company_card_rules_touch before update on public.company_card_rules
  for each row execute function private.touch_updated_at();

create table if not exists public.card_transactions (
  id         uuid primary key default gen_random_uuid(),
  card_id    uuid not null references public.virtual_cards(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  user_id    uuid references auth.users(id) on delete cascade,
  amount     numeric(12,2) not null check (amount > 0),
  currency   char(3) not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  merchant   text not null check (char_length(btrim(merchant)) between 1 and 200),
  txn_date   date not null,
  expense_id uuid unique references public.expenses(id) on delete set null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists card_transactions_card_idx on public.card_transactions(card_id, txn_date);
create index if not exists card_transactions_unmatched_idx on public.card_transactions(company_id) where expense_id is null;

-- ---------- RLS: cardholders read their own; finance manages the company's ----------
alter table public.company_card_rules enable row level security;
create policy card_rules_select on public.company_card_rules for select to authenticated
  using (company_id = (select private.current_company_id()) or (select private.is_admin()));
create policy card_rules_write on public.company_card_rules for all to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'))
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));

alter table public.card_transactions enable row level security;
create policy card_txn_select on public.card_transactions for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));
create policy card_txn_insert on public.card_transactions for insert to authenticated
  with check ((select private.is_admin()) or private.is_company_role(private.current_company_id(), 'finance_manager'));
create policy card_txn_update on public.card_transactions for update to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'))
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));
create policy card_txn_delete on public.card_transactions for delete to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));

-- ---------- Matching ----------
create or replace function private.norm_merchant(_m text)
returns text language sql immutable set search_path = '' as $$
  -- Accents folded (Café = Cafe), ASCII punctuation dropped; letters of other scripts (Arabic) are kept.
  select btrim(regexp_replace(regexp_replace(
           translate(lower(coalesce(_m, '')), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœ', 'aaaaaaceeeeiiiinooooouuuuyyo'),
           '[[:punct:]]', ' ', 'g'), '\s+', ' ', 'g'));
$$;

/** Same rule as services/cardMatching.ts: one name contains the other, or they share their first word (3+ letters). */
create or replace function private.merchant_similar(a text, b text)
returns boolean language sql immutable set search_path = '' as $$
  select x <> '' and y <> '' and (
           position(x in y) > 0 or position(y in x) > 0
           or (char_length(split_part(x, ' ', 1)) >= 3 and split_part(x, ' ', 1) = split_part(y, ' ', 1)))
    from (select private.norm_merchant(a) x, private.norm_merchant(b) y) s;
$$;

/** The best unmatched expense for a transaction: cardholder's, same amount and currency, ±2 days, similar merchant. */
create or replace function private.find_match(_user uuid, _amount numeric, _currency text, _date date, _merchant text, _exclude uuid default null)
returns uuid language sql stable security definer set search_path = '' as $$
  select e.id from public.expenses e
   where e.user_id = _user and e.status <> 'rejected'
     and e.amount = _amount and e.currency = _currency
     and e.expense_date between _date - 2 and _date + 2
     and private.merchant_similar(e.merchant, _merchant)
     and not exists (select 1 from public.card_transactions t where t.expense_id = e.id and t.id is distinct from _exclude)
   order by abs(e.expense_date - _date), e.created_at
   limit 1;
$$;

create or replace function private.card_txn_before()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.virtual_cards;
begin
  select * into c from public.virtual_cards where id = new.card_id;
  if not found then raise exception 'Unknown card'; end if;
  if (select auth.uid()) is not null and not private.is_admin() and c.company_id is distinct from private.current_company_id() then
    raise exception 'The card must belong to your company';
  end if;
  new.company_id := c.company_id;
  new.user_id := c.user_id;
  if tg_op = 'UPDATE' and new.card_id <> old.card_id then raise exception 'A transaction cannot move to another card'; end if;
  if new.expense_id is not null then
    if not exists (select 1 from public.expenses where id = new.expense_id and user_id = c.user_id) then
      raise exception 'A transaction can only be matched to the cardholder''s own expense';
    end if;
  elsif tg_op = 'INSERT' then
    new.expense_id := private.find_match(c.user_id, new.amount, new.currency, new.txn_date, new.merchant);
  end if;
  return new;
end $$;
create trigger card_txn_before before insert or update on public.card_transactions
  for each row execute function private.card_txn_before();

-- ---------- Blocking ----------
create or replace function private.recompute_receipt_block(_card uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.virtual_cards;
  days integer;
  overdue boolean;
begin
  select * into c from public.virtual_cards where id = _card;
  if not found then return; end if;
  select block_after_days into days from public.company_card_rules where company_id = c.company_id;
  overdue := days is not null and exists (
    select 1 from public.card_transactions t left join public.expenses e on e.id = t.expense_id
     where t.card_id = _card and t.txn_date < current_date - days and (e.id is null or e.receipt_path is null));
  if overdue = c.receipt_blocked then return; end if;
  perform set_config('app.receipt_block', 'on', true);
  update public.virtual_cards
     set receipt_blocked = overdue,
         status = case when overdue then 'frozen'::public.card_status else 'active'::public.card_status end
   where id = _card;
  perform set_config('app.receipt_block', '', true);
  insert into public.notifications (user_id, title, message, type) values (c.user_id,
    case when overdue then 'Card paused: receipts missing' else 'Card active again' end,
    case when overdue then format('Card •••• %s is paused until you add the missing receipts.', c.last_four)
         else format('Thanks, all receipts are in. Card •••• %s works again.', c.last_four) end,
    case when overdue then 'warning' else 'success' end);
end $$;

/** Cardholders and finance cannot lift a receipt block by hand; only the receipts can. */
create or replace function private.cards_receipt_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_setting('app.receipt_block', true) = 'on' then return new; end if;
  if new.receipt_blocked is distinct from old.receipt_blocked then
    raise exception 'The receipt block is set by the database';
  end if;
  if old.receipt_blocked and new.status = 'active' then
    raise exception 'This card stays paused until the missing receipts are added';
  end if;
  return new;
end $$;
drop trigger if exists cards_receipt_guard on public.virtual_cards;
create trigger cards_receipt_guard before update on public.virtual_cards
  for each row execute function private.cards_receipt_guard();

create or replace function private.card_txn_after()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform private.recompute_receipt_block(old.card_id); end if;
  if tg_op in ('INSERT', 'UPDATE') then perform private.recompute_receipt_block(new.card_id); end if;
  return null;
end $$;
create trigger card_txn_after after insert or update or delete on public.card_transactions
  for each row execute function private.card_txn_after();

/** A new claim (or a receipt added to one) may match a waiting transaction and lift a block. */
create or replace function private.expenses_match_card()
returns trigger language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  for t in
    select ct.id, ct.card_id from public.card_transactions ct
     where ct.user_id = new.user_id and ct.expense_id is null
       and ct.amount = new.amount and ct.currency = new.currency
       and ct.txn_date between new.expense_date - 2 and new.expense_date + 2
       and private.merchant_similar(ct.merchant, new.merchant)
       and not exists (select 1 from public.card_transactions x where x.expense_id = new.id)
     order by abs(ct.txn_date - new.expense_date) limit 1
  loop
    update public.card_transactions set expense_id = new.id where id = t.id;  -- card_txn_after recomputes the block
  end loop;
  if tg_op = 'UPDATE' then
    perform private.recompute_receipt_block(ct.card_id) from public.card_transactions ct where ct.expense_id = new.id;
  end if;
  return null;
end $$;
drop trigger if exists expenses_match_card on public.expenses;
create trigger expenses_match_card after insert or update of receipt_path, amount, merchant, expense_date on public.expenses
  for each row execute function private.expenses_match_card();

/** Changing the rule re-checks every card of the company at once. */
create or replace function private.card_rules_after()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.recompute_receipt_block(c.id) from public.virtual_cards c where c.company_id = new.company_id;
  return null;
end $$;
create trigger card_rules_after after insert or update on public.company_card_rules
  for each row execute function private.card_rules_after();

/** Daily: dates move on, so a transaction can become overdue without any write. */
create or replace function private.run_receipt_blocks()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer := 0; c uuid;
begin
  for c in select v.id from public.virtual_cards v join public.company_card_rules r on r.company_id = v.company_id
            where r.block_after_days is not null or v.receipt_blocked loop
    perform private.recompute_receipt_block(c); n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.run_receipt_blocks() from public, anon, authenticated;

select cron.schedule('receipt-blocks-daily', '23 2 * * *', 'select private.run_receipt_blocks()');
