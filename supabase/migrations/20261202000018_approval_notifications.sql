-- MSJ-60: when a claim or a booking request is decided by someone else (finance manager, provider,
-- admin), its owner gets a live notification (Supabase Realtime on public.notifications, the bell in the app).
create or replace function private.notify_decision()
returns trigger language plpgsql security definer set search_path = '' as $$
declare what text; amt text;
begin
  if new.status is not distinct from old.status then return new; end if;
  if (select auth.uid()) is not distinct from new.user_id then return new; end if; -- your own action: no notice
  if tg_table_name = 'expenses' then
    if new.status::text not in ('approved', 'rejected') then return new; end if;
    amt := to_char(new.amount, 'FM999G999G990D00') || ' ' || new.currency;
    insert into public.notifications(user_id, title, message, type) values (
      new.user_id,
      case when new.status::text = 'approved' then 'Expense approved' else 'Expense rejected' end,
      left(format('%s at %s (%s) was %s.', amt, new.merchant, new.expense_date, new.status), 2000),
      case when new.status::text = 'approved' then 'success' else 'warning' end);
  elsif tg_table_name = 'bookings' then
    if new.status::text not in ('confirmed', 'cancelled') then return new; end if;
    what := coalesce(nullif(new.item_name, ''), 'Your booking request');
    insert into public.notifications(user_id, title, message, type) values (
      new.user_id,
      case when new.status::text = 'confirmed' then 'Booking request confirmed' else 'Booking request cancelled' end,
      left(format('%s is now %s.', what, new.status), 2000),
      case when new.status::text = 'confirmed' then 'success' else 'info' end);
  end if;
  return new;
end $$;
revoke execute on function private.notify_decision() from public;
drop trigger if exists expenses_notify_decision on public.expenses;
drop trigger if exists bookings_notify_decision on public.bookings;
create trigger expenses_notify_decision after update of status on public.expenses
  for each row execute function private.notify_decision();
create trigger bookings_notify_decision after update of status on public.bookings
  for each row execute function private.notify_decision();
